// features/home/widgets/TopMovers.js (opens Card Detail)
import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Tile from '../../../components/Tile';
import Sparkline from '../../../components/Sparkline';
import { colors } from '../../../theme/colors';
import { pickBaseline } from '../../../services/collectionHistory';

const PREF_KEY = 'cardiq:home:topMoversDays';

function getPriceFromRecord(c) {
  const finish = c.chosen_finish || 'nonfoil';
  const key = finish === 'foil' ? 'usd_foil' : (finish === 'etched' ? 'usd_etched' : 'usd');
  const val = c?.prices?.[key] ?? c?.prices?.usd ?? c?.prices?.usd_foil ?? c?.prices?.usd_etched;
  const num = typeof val === 'string' ? parseFloat(val) : val;
  return Number.isFinite(num) ? num : null;
}

function computeDeltaPct(history, latestOverride=null, baselineDays=30) {
  if (!Array.isArray(history) || history.length === 0) return null;
  const latestHist = history[0];
  const baseline = pickBaseline(history, baselineDays) || (history.length > 1 ? history[history.length - 1] : null);
  const latest = typeof latestOverride === 'number' ? latestOverride : (Number(latestHist?.price) || null);
  const base = Number(baseline?.price) || null;
  if (!(latest > 0) || !(base > 0)) return null;
  return ((latest - base) / base) * 100;
}

export default function TopMovers({ collection=[], historyMap={}, defaultDays=30, onOpenCard }) {
  const [days, setDays] = useState(defaultDays);

  useEffect(() => { (async () => {
    try { const raw = await AsyncStorage.getItem(PREF_KEY); if (raw) setDays(Number(raw) || defaultDays); } catch {}
  })(); }, [defaultDays]);
  useEffect(() => { (async () => {
    try { await AsyncStorage.setItem(PREF_KEY, String(days)); } catch {}
  })(); }, [days]);

  const rows = useMemo(() => {
    const tmp = [];
    for (const c of collection) {
      const key = `${c.scryfall_id}|${c.chosen_finish || 'nonfoil'}`;
      const hist = Array.isArray(historyMap[key]) ? historyMap[key] : [];
      const latestNow = getPriceFromRecord(c);
      const deltaPct = computeDeltaPct(hist, latestNow, days);
      if (typeof deltaPct === 'number') {
        tmp.push({ id: c.id, name: c.name, finish: c.chosen_finish || 'nonfoil', deltaPct, hist, card: c });
      }
    }
    tmp.sort((a,b) => b.deltaPct - a.deltaPct);
    const ups = tmp.slice(0, 8);
    const downs = tmp.slice(-8).reverse();
    return { ups, downs };
  }, [collection, historyMap, days]);

  const Row = ({ item }) => (
    <TouchableOpacity onPress={() => onOpenCard?.(item.card)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomColor: '#1a2140', borderBottomWidth: 1 }}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{item.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{item.finish}</Text>
        </View>
        <Text style={{ width: 72, textAlign: 'right', color: item.deltaPct >= 0 ? '#7AF8A0' : '#FF9AA2', fontWeight: '700' }}>
          {item.deltaPct >= 0 ? '▲ ' : '▼ '}{Math.abs(item.deltaPct).toFixed(1)}%
        </Text>
        <View style={{ width: 8 }} />
        <Sparkline data={item.hist} width={84} height={28} glow={item.deltaPct >= 0} />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>Top Movers</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[7, 30].map((d) => (
            <TouchableOpacity key={d} onPress={() => setDays(d)}>
              <Text style={{ color: days === d ? colors.accent : colors.subtext }}>{d}d</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tile style={{ flex: 1 }}>
          <Text style={{ color: colors.subtext, marginBottom: 8 }}>Top ↑</Text>
          {rows.ups.length ? (
            <FlatList data={rows.ups} keyExtractor={(it) => it.id} renderItem={Row} />
          ) : (
            <Text style={{ color: colors.muted }}>Not enough history for {days}d yet.</Text>
          )}
        </Tile>
        <Tile style={{ flex: 1 }}>
          <Text style={{ color: colors.subtext, marginBottom: 8 }}>Top ↓</Text>
          {rows.downs.length ? (
            <FlatList data={rows.downs} keyExtractor={(it) => it.id} renderItem={Row} />
          ) : (
            <Text style={{ color: colors.muted }}>Not enough history for {days}d yet.</Text>
          )}
        </Tile>
      </View>
    </View>
  );
}
