// features/card/CardDetailModal.js
import React, { useMemo, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../../theme/colors';
import Tile from '../../components/Tile';
import PriceChart from '../../components/PriceChart';

const STORAGE = { collection: 'cardiq:collection' };

function keyForFinish(f) {
  return f === 'foil' ? 'usd_foil' : (f === 'etched' ? 'usd_etched' : 'usd');
}

function currentPrice(card, finishOverride) {
  const f = finishOverride || card.chosen_finish || 'nonfoil';
  const key = keyForFinish(f);
  const v = card?.prices?.[key] ?? card?.prices?.usd ?? card?.prices?.usd_foil ?? card?.prices?.usd_etched;
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}

export default function CardDetailModal({
  visible,
  card,
  history=[],
  onClose,
  onUpdateCard, // (updatedCard) => void
  onRemoveCard, // (cardId) => void
  onAddAlert,   // optional
}) {
  const [finish, setFinish] = useState(card?.chosen_finish || 'nonfoil');

  const qty = Number(card?.qty || 1);
  const priceNow = currentPrice(card, finish);
  const subtotal = priceNow ? (priceNow * qty) : null;

  const pnlAbs = useMemo(() => {
    const basis = Number(card?.entry_price);
    if (!(basis > 0) || !(priceNow > 0)) return null;
    return (priceNow - basis) * qty;
  }, [card, priceNow, qty]);

  const pnlPct = useMemo(() => {
    const basis = Number(card?.entry_price);
    if (!(basis > 0) || !(priceNow > 0)) return null;
    return ((priceNow - basis) / basis) * 100;
  }, [card, priceNow]);

  const applyQty = async (delta) => {
    const nextQty = Math.max(0, qty + delta);
    const updated = { ...card, qty: nextQty };
    try {
      const raw = await AsyncStorage.getItem(STORAGE.collection);
      const list = raw ? JSON.parse(raw) : [];
      const out = list.map((c) => (c.id === card.id ? updated : c));
      await AsyncStorage.setItem(STORAGE.collection, JSON.stringify(out));
      onUpdateCard?.(updated);
    } catch {}
  };

  const setChosenFinish = async (f) => {
    setFinish(f);
    const updated = { ...card, chosen_finish: f };
    try {
      const raw = await AsyncStorage.getItem(STORAGE.collection);
      const list = raw ? JSON.parse(raw) : [];
      const out = list.map((c) => (c.id === card.id ? updated : c));
      await AsyncStorage.setItem(STORAGE.collection, JSON.stringify(out));
      onUpdateCard?.(updated);
    } catch {}
  };

  const removeCard = async () => {
    Alert.alert('Remove from Collection', `Remove “${card.name}”?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try {
          const raw = await AsyncStorage.getItem(STORAGE.collection);
          const list = raw ? JSON.parse(raw) : [];
          const out = list.filter((c) => c.id !== card.id);
          await AsyncStorage.setItem(STORAGE.collection, JSON.stringify(out));
          onRemoveCard?.(card.id);
          onClose?.();
        } catch {}
      }}
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, maxHeight: '90%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', flex: 1 }} numberOfLines={2}>
              {card?.name || 'Card'}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: colors.subtext, fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>

          {/* Price + P&L */}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <Tile style={{ flex: 1 }}>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Current</Text>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700', marginTop: 4 }}>
                {priceNow ? `$${priceNow.toFixed(2)}` : '—'}
              </Text>
            </Tile>
            <Tile style={{ flex: 1 }}>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Entry</Text>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700', marginTop: 4 }}>
                {card?.entry_price > 0 ? `$${card.entry_price.toFixed(2)}` : '—'}
              </Text>
            </Tile>
            <Tile style={{ flex: 1 }}>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>P&L</Text>
              <Text style={{ color: pnlAbs == null ? colors.muted : (pnlAbs >= 0 ? '#7AF8A0' : '#FF9AA2'), fontSize: 22, fontWeight: '700', marginTop: 4 }}>
                {pnlAbs == null ? '—' : `${pnlAbs >= 0 ? '+' : '−'}$${Math.abs(pnlAbs).toFixed(2)}`}
              </Text>
            </Tile>
          </View>

          {/* Chart */}
          <View style={{ marginTop: 12 }}>
            <PriceChart history={history} />
          </View>

          {/* Finish & Qty */}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
            <Tile style={{ flex: 1 }}>
              <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 6 }}>Finish</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(card?.finishes || ['nonfoil']).map((f) => (
                  <TouchableOpacity key={f} onPress={() => setFinish(f)} onLongPress={() => setChosenFinish(f)}>
                    <Text style={{ color: finish === f ? colors.accent : colors.text, fontWeight: finish === f ? '700' : '500' }}>
                      {f}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={{ color: colors.muted, marginTop: 6, fontSize: 11 }}>Tip: long-press to set as chosen.</Text>
            </Tile>
            <Tile style={{ flex: 1 }}>
              <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 6 }}>Quantity</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <TouchableOpacity onPress={() => applyQty(-1)}><Text style={{ color: colors.text, fontSize: 20 }}>−</Text></TouchableOpacity>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', minWidth: 24, textAlign: 'center' }}>{qty}</Text>
                <TouchableOpacity onPress={() => applyQty(+1)}><Text style={{ color: colors.text, fontSize: 20 }}>+</Text></TouchableOpacity>
              </View>
              <Text style={{ color: colors.muted, marginTop: 6, fontSize: 11 }}>
                {subtotal != null ? `Subtotal: $${subtotal.toFixed(2)}` : 'Subtotal: —'}
              </Text>
            </Tile>
          </View>

          {/* Actions */}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => onAddAlert ? onAddAlert(card) : Alert.alert('Alerts', 'Add Alert is coming soon.')}>
              <Tile style={{ alignItems: 'center' }}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Add Alert</Text>
              </Tile>
            </TouchableOpacity>
            <TouchableOpacity style={{ flex: 1 }} onPress={removeCard}>
              <Tile style={{ alignItems: 'center' }}>
                <Text style={{ color: '#FF9AA2', fontWeight: '700' }}>Remove</Text>
              </Tile>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
