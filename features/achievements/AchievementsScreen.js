// features/achievements/AchievementsScreen.js
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCollectionStats } from '../../hooks/useCollectionStats';
import GlassCard from '../../components/GlassCard';
import { t } from '../../theme/tokens';

const K = { COLLECTION: '@CardIQ/collection_items', SCANS: '@CardIQ/stats_scans' };

function Bar({ pct }) {
  const p = Math.max(0, Math.min(100, pct));
  return (
    <View
      style={{
        height: 8,
        backgroundColor: t.colors.glass,
        borderRadius: 999,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: t.colors.border,
      }}
    >
      <View style={{ width: `${p}%`, height: '100%', backgroundColor: t.colors.accent }} />
    </View>
  );
}

export default function AchievementsScreen() {
  const { totalValue = 0 } = useCollectionStats();
  const [collection, setCollection] = useState([]);
  const [scans, setScans] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const rawCol = await AsyncStorage.getItem(K.COLLECTION);
        setCollection(rawCol ? JSON.parse(rawCol) : []);
      } catch {}
      try {
        const rawScans = await AsyncStorage.getItem(K.SCANS);
        setScans(Number(rawScans || 0));
      } catch {}
    })();
  }, []);

  const owned = useMemo(
    () => collection.reduce((s, it) => s + (Number(it.quantity) || 0), 0),
    [collection]
  );

  const setsCount = useMemo(() => {
    const set = new Set();
    for (const it of collection) {
      if (it.set_name) set.add(it.set_name);
    }
    return set.size;
  }, [collection]);

  const maxCopies = useMemo(() => {
    const map = new Map();
    for (const it of collection) {
      const key = it.card_id || it.name;
      map.set(key, (map.get(key) || 0) + (Number(it.quantity) || 0));
    }
    return [...map.values(), 0].reduce((a, b) => Math.max(a, b), 0);
  }, [collection]);

  const items = [
    { key: 'rookie', title: 'Rookie Collector', desc: 'Own 10 cards', target: 10, value: owned },
    { key: 'serious', title: 'Serious Collector', desc: 'Own 100 cards', target: 100, value: owned },
    { key: 'nestegg', title: 'First $500', desc: 'Portfolio hits $500', target: 500, value: Number(totalValue || 0) },
    { key: 'whale', title: 'Mini Whale', desc: 'Portfolio hits $2,500', target: 2500, value: Number(totalValue || 0) },
    { key: 'firstscan', title: 'First Scan', desc: 'Complete one scan', target: 1, value: scans },
    { key: 'multiscan', title: 'Speed Scanner', desc: 'Do 10 scans', target: 10, value: scans },
    { key: 'diverse', title: 'Format Explorer', desc: 'Cards from 5 sets', target: 5, value: setsCount },
    { key: 'playset', title: 'Playset Master', desc: 'Own 4 copies of a card', target: 4, value: maxCopies },
    { key: 'mythic', title: 'Mythic Hunter', desc: 'Own a Mythic (demo)', target: 1, value: 0 },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.colors.bg }} contentContainerStyle={{ paddingBottom: t.space.lg }}>
      <GlassCard title="Achievements" style={{ margin: t.space.lg, marginBottom: 0 }}>
        <Text style={{ color: t.colors.subtext, marginBottom: t.space.sm }}>
          Quick, satisfying milestones for app usage and collection growth. (Demo-friendly—some are estimates.)
        </Text>
        <View style={{ gap: t.space.sm }}>
          {items.map((it) => {
            const pct = Math.min(100, Math.round((it.value / it.target) * 100));
            const done = it.value >= it.target;
            return (
              <View
                key={it.key}
                style={{
                  backgroundColor: t.colors.glass,
                  borderColor: done ? t.colors.up : t.colors.border,
                  borderWidth: 1,
                  borderRadius: t.radii.md,
                  padding: t.space.sm,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: t.colors.text, fontWeight: '800' }}>{it.title}</Text>
                  <Text style={{ color: done ? t.colors.up : t.colors.subtext, fontWeight: '900' }}>
                    {done ? '✓' : `${pct}%`}
                  </Text>
                </View>
                <Text style={{ color: t.colors.subtext, marginTop: 2 }}>{it.desc}</Text>
                <View style={{ marginTop: t.space.sm }}>
                  <Bar pct={pct} />
                </View>
              </View>
            );
          })}
        </View>
      </GlassCard>
    </ScrollView>
  );
}
