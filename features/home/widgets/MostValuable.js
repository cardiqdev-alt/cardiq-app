// features/home/widgets/MostValuable.js (opens Card Detail)
import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import Tile from '../../../components/Tile';
import Sparkline from '../../../components/Sparkline';
import { colors } from '../../../theme/colors';

function priceFor(c) {
  const finish = c.chosen_finish || 'nonfoil';
  const key = finish === 'foil' ? 'usd_foil' : (finish === 'etched' ? 'usd_etched' : 'usd');
  const v = c?.prices?.[key] ?? c?.prices?.usd ?? c?.prices?.usd_foil ?? c?.prices?.usd_etched;
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}
export default function MostValuable({ collection=[], historyMap={}, onOpenCard }) {
  const [mode, setMode] = useState('subtotal'); // 'subtotal' | 'price'

  const rows = useMemo(() => {
    const tmp = [];
    for (const c of collection) {
      const p = priceFor(c);
      if (!(p > 0)) continue;
      const qty = Number(c.qty || 1);
      const key = `${c.scryfall_id}|${c.chosen_finish || 'nonfoil'}`;
      const hist = Array.isArray(historyMap[key]) ? historyMap[key] : [];
      tmp.push({ id: c.id, name: c.name, finish: c.chosen_finish || 'nonfoil', qty, price: p, subtotal: p * qty, hist, card: c });
    }
    tmp.sort((a,b) => (mode === 'price' ? b.price - a.price : b.subtotal - a.subtotal));
    return tmp.slice(0, 10);
  }, [collection, historyMap, mode]);

  const Row = ({ item }) => (
    <TouchableOpacity onPress={() => onOpenCard?.(item.card)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomColor: '#1a2140', borderBottomWidth: 1 }}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{item.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {`${item.finish} \u2022 qty ${item.qty}`}
          </Text>
        </View>
        <Text style={{ width: 96, textAlign: 'right', color: colors.text, fontWeight: '700' }}>
          {mode === 'price' ? `$${item.price.toFixed(2)}` : `$${item.subtotal.toFixed(2)}`}
        </Text>
        <View style={{ width: 8 }} />
        <Sparkline data={item.hist} width={84} height={28} />
      </View>
    </TouchableOpacity>
  );

  return (
    <Tile>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>Most Valuable</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['subtotal','price'].map(m => (
            <Text key={m} onPress={() => setMode(m)} style={{ color: mode === m ? colors.accent : colors.subtext }}>
              {m === 'subtotal' ? 'Value' : 'Price'}
            </Text>
          ))}
        </View>
      </View>
      {rows.length ? (
        <FlatList data={rows} keyExtractor={(it) => it.id} renderItem={Row} />
      ) : (
        <Text style={{ color: colors.muted }}>No priced cards yet.</Text>
      )}
    </Tile>
  );
}
