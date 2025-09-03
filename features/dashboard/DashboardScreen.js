import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator } from 'react-native';
import { colors } from '../../theme/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import HeroHeader from '../../components/HeroHeader';
import Tile from '../../components/Tile';
import Sparkline from '../../components/Sparkline';
import { getWatchHistory } from '../../services/history';

const storage = {
  async get(key, fallback) {
    try {
      const v = await AsyncStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
};

const withinPct = (price, target, pct = 0.1) => {
  if (!Number.isFinite(price) || !Number.isFinite(target) || target <= 0) return false;
  return Math.abs(price - target) / target <= pct;
};

export default function DashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [collection, setCollection] = useState([]);
  const [watch, setWatch] = useState([]);
  const [histMap, setHistMap] = useState({});

  useEffect(() => {
    (async () => {
      const coll = await storage.get('cardiq:collection', []);
      const wl = await storage.get('cardiq:watchlist', []);
      setCollection(Array.isArray(coll) ? coll : []);
      setWatch(Array.isArray(wl) ? wl : []);
      setLoading(false);

      const entries = Array.isArray(wl) ? wl.slice(0, 25) : [];
      const pairs = await Promise.all(entries.map(async (w) => [w.scryfall_id, await getWatchHistory(w.scryfall_id, w.finish || 'nonfoil')]));
      const map = {};
      for (const [id, arr] of pairs) map[id] = arr;
      setHistMap(map);
    })();
  }, []);

  const metrics = useMemo(() => {
    const active = watch.filter(x => x.active !== false);
    const weekAgo = Date.now() - 7*24*3600*1000;
    const hits7d = watch.filter(x => x.lastNotifiedAt && new Date(x.lastNotifiedAt).getTime() >= weekAgo).length;

    let total = 0;
    for (const c of collection) {
      const key = c.chosen_finish === 'foil' ? 'usd_foil' : (c.chosen_finish === 'etched' ? 'usd_etched' : 'usd');
      const p = c.prices?.[key] ?? c.prices?.usd ?? c.prices?.usd_foil ?? c.prices?.usd_etched;
      const n = typeof p === 'string' ? parseFloat(p) : p;
      if (Number.isFinite(n)) total += n * (c.qty || 1);
    }

    let deltaPct = null;
    let latest = 0, prev = 0;
    Object.values(histMap).forEach(arr => {
      if (Array.isArray(arr) && arr.length >= 2) {
        latest += Number(arr[0].price) || 0;
        prev   += Number(arr[1].price) || 0;
      }
    });
    if (latest > 0 && prev > 0) {
      deltaPct = ((latest - prev) / prev) * 100;
    }

    const nearTargets = active.filter(x => {
      const price = typeof x.lastPrice === 'number' ? x.lastPrice : NaN;
      if (x.comparator && x.target != null) return withinPct(price, Number(x.target), 0.08);
      if (x.targetBuy != null && Number.isFinite(Number(x.targetBuy))) return withinPct(price, Number(x.targetBuy), 0.08);
      if (x.targetSell != null && Number.isFinite(Number(x.targetSell))) return withinPct(price, Number(x.targetSell), 0.08);
      return false;
    }).slice(0, 8);

    return { activeCount: active.length, hits7d, collectionValue: total, nearTargets, deltaPct };
  }, [collection, watch, histMap]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, gap: 16 }}>
      <Text style={{ color: colors.subtext, fontSize: 12, letterSpacing: 0.5 }}>CardIQ</Text>

      <HeroHeader
        title='Total Collection'
        value={`$${metrics.collectionValue.toFixed(2)}`}
        deltaPct={metrics.deltaPct}
      />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tile style={{ flex: 1 }}>
          <Text style={{ color: colors.subtext, fontSize: 12 }}>Active Alerts</Text>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 4 }}>{String(metrics.activeCount)}</Text>
        </Tile>
        <Tile style={{ flex: 1 }}>
          <Text style={{ color: colors.subtext, fontSize: 12 }}>Alerts (7d)</Text>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 4 }}>{String(metrics.hits7d)}</Text>
        </Tile>
      </View>

      <Tile glow style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16, marginBottom: 6 }}>Near Target</Text>
        <FlatList
          data={metrics.nearTargets}
          keyExtractor={(it) => it.id}
          renderItem={({ item }) => {
            const hist = histMap[item.scryfall_id] || [];
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomColor: '#1a2140', borderBottomWidth: 1 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '600' }}>{item.name}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {item.comparator ? `${item.comparator} $${Number(item.target).toFixed(2)}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {typeof item.lastPrice === 'number' && (
                    <Text style={{ color: colors.subtext, fontSize: 13 }}>${item.lastPrice.toFixed(2)}</Text>
                  )}
                  <Sparkline data={hist} width={96} height={32} glow />
                </View>
              </View>
            );
          }}
          ListEmptyComponent={<Text style={{ color: colors.subtext, marginTop: 8 }}>CardIQ has nothing close yet.</Text>}
        />
      </Tile>
    </View>
  );
}
