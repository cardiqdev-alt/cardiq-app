// components/PriceChart.js
import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Sparkline from './Sparkline';
import { colors } from '../theme/colors';
import { pickBaseline } from '../services/collectionHistory';

const PREF_KEY = 'cardiq:cardDetail:range';

function computeDeltaPct(history, range) {
  if (!Array.isArray(history) || history.length === 0) return null;
  let baseline;
  if (range === 'all') {
    baseline = history[history.length - 1];
  } else {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    baseline = pickBaseline(history, days) || history[history.length - 1];
  }
  const latest = Number(history[0]?.price) || null;
  const base = Number(baseline?.price) || null;
  if (!(latest > 0) || !(base > 0)) return null;
  return ((latest - base) / base) * 100;
}

export default function PriceChart({ history=[] }) {
  const [range, setRange] = useState('30d'); // '7d' | '30d' | '90d' | 'all'

  useEffect(() => { (async () => {
    try { const v = await AsyncStorage.getItem(PREF_KEY); if (v) setRange(v); } catch {}
  })(); }, []);

  useEffect(() => { (async () => {
    try { await AsyncStorage.setItem(PREF_KEY, range); } catch {}
  })(); }, [range]);

  const deltaPct = useMemo(() => computeDeltaPct(history, range), [history, range]);

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['7d','30d','90d','all'].map((r) => (
            <TouchableOpacity key={r} onPress={() => setRange(r)}>
              <Text style={{ color: range === r ? colors.accent : colors.subtext, fontWeight: range === r ? '700' : '500' }}>{r.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={{ color: deltaPct == null ? colors.muted : (deltaPct >= 0 ? '#7AF8A0' : '#FF9AA2'), fontWeight: '700' }}>
          {deltaPct == null ? '—' : `${deltaPct >= 0 ? '▲' : '▼'} ${Math.abs(deltaPct).toFixed(1)}%`}
        </Text>
      </View>
      <Sparkline data={history} width={null} height={120} glow />
    </View>
  );
}
