// features/home/HomeScreen.js
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  Modal,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCollectionStats } from '../../hooks/useCollectionStats';
import {
  initSnapshots,
  getLastSnapshotTS,
  snapshotNow,
  getSnapshotsForCard,
} from '../../services/snapshots';
import { enableDemo, resetDemo, isDemoEnabled } from '../../services/demo';
import { CARD_IMAGE_URIS } from '../../services/images';
import GlassCard from '../../components/GlassCard';
import Chip from '../../components/Chip';
import CTAButton from '../../components/CTAButton';
import { t } from '../../theme/tokens';

function CardThumb({ card_id, name, set_name, size = 44 }) {
  const uri = card_id ? CARD_IMAGE_URIS[card_id] : undefined;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: t.radii.sm,
          borderWidth: 1,
          borderColor: t.colors.border,
          backgroundColor: t.colors.glass,
        }}
        resizeMode="cover"
      />
    );
  }
  const label = (set_name || name || '?').toString().slice(0, 3).toUpperCase();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: t.radii.sm,
        backgroundColor: t.colors.glass,
        borderWidth: 1,
        borderColor: t.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: t.colors.subtext, fontWeight: '900' }}>{label}</Text>
    </View>
  );
}

const COLLECTION_KEYS = [
  '@CardIQ/collection_items',
  '@CardIQ/collection',
  'collection_items',
  'collection',
];
const TROPHY_KEY = '@CardIQ/trophy_ids_v1';

function Sparkline({ points = [], width = 220, height = 48, barWidth = 4, gap = 2 }) {
  const vals = points.map((p) => p.price).filter((v) => Number.isFinite(v));
  if (!vals.length) return <View style={{ height, width }} />;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const scale = (v) => {
    if (max === min) return Math.round(height * 0.6);
    return Math.round(((v - min) / (max - min)) * (height * 0.9) + height * 0.05);
  };
  const bars = vals.map((v, i) => ({ i, h: Math.max(2, scale(v)) }));
  const totalBars = Math.min(bars.length, Math.floor(width / (barWidth + gap)));
  const sample = bars.slice(-totalBars);
  return (
    <View style={{ height, width, flexDirection: 'row', alignItems: 'flex-end' }}>
      {sample.map((b) => (
        <View
          key={b.i}
          style={{
            width: barWidth,
            height: b.h,
            marginRight: gap,
            backgroundColor: t.colors.accent,
            borderRadius: 2,
            opacity: 0.9,
          }}
        />
      ))}
    </View>
  );
}

async function getOwnedCount() {
  for (const k of COLLECTION_KEYS) {
    const raw = await AsyncStorage.getItem(k);
    if (raw) {
      try {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          return list.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
        }
      } catch {}
    }
  }
  return 0;
}

export default function HomeScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [ownedCount, setOwnedCount] = useState(0);
  const [moversWindow, setMoversWindow] = useState('30d');
  const [initBusy, setInitBusy] = useState(true);
  const [initErr, setInitErr] = useState(null);
  const [demoMode, setDemoMode] = useState(false);

  const [trophyIds, setTrophyIds] = useState([]);
  const [trophyEdit, setTrophyEdit] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [detailPoints, setDetailPoints] = useState([]);

  const {
    loading,
    totalValue,
    topMovers7 = [],
    topMovers30 = [],
    recentAdds = [],
    mostValuable = [],
    multiples = [],
    refresh,
  } = useCollectionStats();

  const topMovers = moversWindow === '7d' ? topMovers7 : topMovers30;

  useEffect(() => {
    (async () => {
      try {
        if (typeof initSnapshots === 'function') await initSnapshots();
        const last = await getLastSnapshotTS();
        if (!last) {
          await snapshotNow({
            priceFetcher: async () => 10 + Math.random() * 20,
            onlyCardsInCollection: true,
          });
        }
        await refresh();
        setOwnedCount(await getOwnedCount());
        setDemoMode(await isDemoEnabled());
        const rawT = await AsyncStorage.getItem(TROPHY_KEY);
        setTrophyIds(rawT ? JSON.parse(rawT) || [] : []);
        setInitErr(null);
      } catch (e) {
        setInitErr(String(e?.message || e));
      } finally {
        setInitBusy(false);
      }
    })();
  }, [refresh]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
      setOwnedCount(await getOwnedCount());
      const rawT = await AsyncStorage.getItem(TROPHY_KEY);
      setTrophyIds(rawT ? JSON.parse(rawT) || [] : []);
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const handleEnableDemo = useCallback(async () => {
    setInitBusy(true);
    await enableDemo();
    await refresh();
    setOwnedCount(await getOwnedCount());
    setDemoMode(true);
    setInitBusy(false);
  }, [refresh]);

  const handleResetDemo = useCallback(async () => {
    setInitBusy(true);
    await resetDemo();
    await refresh();
    setOwnedCount(await getOwnedCount());
    setDemoMode(false);
    setInitBusy(false);
  }, [refresh]);

  const candidateMap = useMemo(() => {
    const map = new Map();
    const put = (x) => {
      if (!x || !x.card_id) return;
      if (!map.has(x.card_id)) map.set(x.card_id, x);
    };
    mostValuable.forEach(put);
    recentAdds.forEach(put);
    multiples.forEach(put);
    topMovers7.forEach(put);
    topMovers30.forEach(put);
    return map;
  }, [mostValuable, recentAdds, multiples, topMovers7, topMovers30]);

  const trophyList = useMemo(() => {
    if (trophyIds.length > 0) {
      const rows = trophyIds.map((id) => candidateMap.get(id)).filter(Boolean);
      return rows.slice(0, 10);
    }
    return (mostValuable || []).slice(0, 10);
  }, [trophyIds, candidateMap, mostValuable]);

  const setTrophy = async (nextIds) => {
    setTrophyIds(nextIds);
    await AsyncStorage.setItem(TROPHY_KEY, JSON.stringify(nextIds));
  };

  const toggleTrophy = useCallback(
    async (card_id) => {
      const next = trophyIds.includes(card_id)
        ? trophyIds.filter((id) => id !== card_id)
        : [...trophyIds, card_id].slice(0, 10);
      await setTrophy(next);
    },
    [trophyIds]
  );

  const resetTrophyToTop10 = useCallback(async () => {
    const next = (mostValuable || []).slice(0, 10).map((it) => it.card_id);
    await setTrophy(next);
  }, [mostValuable]);

  const clearTrophy = useCallback(async () => {
    await setTrophy([]);
  }, []);

  const openDetail = useCallback(async (item) => {
    setDetailItem(item);
    try {
      const series = await getSnapshotsForCard(item.card_id);
      setDetailPoints(series.slice(-60));
    } catch {
      setDetailPoints([]);
    }
    setDetailOpen(true);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: t.space.lg, gap: t.space.lg }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={t.colors.text}
          />
        }
      >
        {/* Showtime banner */}
        <GlassCard>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <View style={{ flex: 1, paddingRight: t.space.md }}>
              <Text style={{ color: t.colors.text, fontWeight: '900', fontSize: t.text.lg }}>
                CardIQ • Showtime Mode
              </Text>
              <Text style={{ color: t.colors.subtext, marginTop: 2 }}>
                One tap seeds a gorgeous sample collection with history.
              </Text>
            </View>
            {!demoMode ? (
              <CTAButton title="Enable Demo" onPress={handleEnableDemo} />
            ) : (
              <CTAButton title="Reset Demo" variant="secondary" onPress={handleResetDemo} />
            )}
          </View>
          {initBusy ? (
            <View
              style={{
                marginTop: t.space.sm,
                flexDirection: 'row',
                alignItems: 'center',
                gap: t.space.sm,
              }}
            >
              <ActivityIndicator size="small" color={t.colors.text} />
              <Text style={{ color: t.colors.subtext }}>Preparing demo…</Text>
            </View>
          ) : initErr ? (
            <Text style={{ color: t.colors.down, marginTop: t.space.sm }}>Init error: {initErr}</Text>
          ) : null}
        </GlassCard>

        {/* KPIs */}
        <View style={{ flexDirection: 'row', gap: t.space.md }}>
          <GlassCard style={{ flex: 1 }}>
            <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>Owned Cards</Text>
            <Text
              style={{
                color: t.colors.text,
                fontSize: t.text.lg,
                fontWeight: '900',
                marginTop: 4,
              }}
            >
              {ownedCount}
            </Text>
          </GlassCard>
          <GlassCard style={{ flex: 1 }}>
            <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>Total Value</Text>
            <Text
              style={{
                color: t.colors.text,
                fontSize: t.text.lg,
                fontWeight: '900',
                marginTop: 4,
              }}
            >
              ${Number(totalValue || 0).toLocaleString()}
            </Text>
          </GlassCard>
        </View>

        {/* TROPHY ROOM */}
        <GlassCard
          title="Trophy Room"
          right={
            <View style={{ flexDirection: 'row', gap: t.space.sm }}>
              {trophyEdit ? (
                <>
                  <Chip label="Reset Top 10" onPress={resetTrophyToTop10} />
                  <Chip label="Clear" onPress={clearTrophy} />
                  <Chip label="Done" active onPress={() => setTrophyEdit(false)} />
                </>
              ) : (
                <Chip label="Manage" onPress={() => setTrophyEdit(true)} />
              )}
            </View>
          }
        >
          {trophyList.length === 0 ? (
            <Text style={{ color: t.colors.subtext }}>
              No selections yet. Defaults to your 10 most valuable cards.
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
              {trophyList.map((it) => {
                const isChosen = trophyIds.includes(it.card_id);
                return (
                  <Pressable
                    key={it.card_id}
                    onPress={() => (trophyEdit ? toggleTrophy(it.card_id) : openDetail(it))}
                    style={{ width: '50%', paddingHorizontal: 6, marginBottom: 12 }}
                  >
                    <View
                      style={{
                        backgroundColor: t.colors.glass,
                        borderColor: isChosen ? t.colors.accent : t.colors.border,
                        borderWidth: 1,
                        borderRadius: t.radii.md,
                        padding: t.space.md,
                      }}
                    >
                      <CardThumb
                        card_id={it.card_id}
                        name={it.name}
                        set_name={it.set_name}
                        size={56}
                      />
                      <View style={{ marginTop: t.space.sm }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              color: t.colors.text,
                              fontWeight: '700',
                              flex: 1,
                              paddingRight: t.space.sm,
                            }}
                          >
                            {it.name}
                          </Text>
                          <Text
                            style={{
                              color: isChosen ? t.colors.accent : t.colors.subtext,
                              fontWeight: '900',
                            }}
                          >
                            {isChosen ? '★' : '☆'}
                          </Text>
                        </View>
                        <Text style={{ color: t.colors.subtext, marginTop: 2 }} numberOfLines={1}>
                          {it.set_name || ''}
                          {it.finish ? ` • ${it.finish}` : ''}
                        </Text>
                        <Text
                          style={{
                            color: t.colors.text,
                            marginTop: t.space.sm,
                            fontWeight: '800',
                          }}
                        >
                          ${Number(it.value ?? it.price ?? 0).toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </GlassCard>

        {/* Top Movers */}
        <GlassCard
          title="Top Movers"
          right={
            <View style={{ flexDirection: 'row', gap: t.space.xs }}>
              {['7d', '30d'].map((w) => (
                <Chip
                  key={w}
                  label={w}
                  active={moversWindow === w}
                  onPress={() => setMoversWindow(w)}
                />
              ))}
            </View>
          }
        >
          {initBusy && loading ? (
            <Text style={{ color: t.colors.subtext }}>Loading…</Text>
          ) : topMovers.length === 0 ? (
            <Text style={{ color: t.colors.subtext }}>No movers yet. Tap “Enable Demo”.</Text>
          ) : (
            <View style={{ gap: t.space.sm }}>
              {topMovers.map((it) => (
                <Pressable
                  key={it.card_id}
                  onPress={() => openDetail(it)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
                    <CardThumb card_id={it.card_id} name={it.name} set_name={it.set_name} />
                    <View style={{ marginLeft: t.space.sm, flex: 1 }}>
                      <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
                        {it.name}
                      </Text>
                      <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>
                        {moversWindow} • {it.quantity}x • ${it.then.toFixed(2)} → ${it.current.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      color: it.pct >= 0 ? t.colors.up : t.colors.down,
                      fontWeight: '700',
                    }}
                  >
                    {it.pct >= 0 ? '▲' : '▼'} {Math.abs(it.pct).toFixed(2)}%
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </GlassCard>

        {/* Recent Additions */}
        <GlassCard title="Recent Additions">
          {initBusy && loading ? (
            <Text style={{ color: t.colors.subtext }}>Loading…</Text>
          ) : recentAdds.length === 0 ? (
            <Text style={{ color: t.colors.subtext }}>Add your first card (or Enable Demo).</Text>
          ) : (
            <View style={{ gap: t.space.sm }}>
              {recentAdds.map((it) => (
                <Pressable
                  key={it.card_id + ':' + (it.added_at || '')}
                  onPress={() => openDetail(it)}
                  style={{ flexDirection: 'row', alignItems: 'center' }}
                >
                  <CardThumb card_id={it.card_id} name={it.name} set_name={it.set_name} />
                  <View style={{ marginLeft: t.space.sm, flex: 1 }}>
                    <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
                      {it.name}
                    </Text>
                    <Text numberOfLines={1} style={{ color: t.colors.subtext, fontSize: t.text.xs }}>
                      {it.set_name}
                      {it.finish ? ` • ${it.finish}` : ''} • x{it.quantity}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </GlassCard>

        {/* Most Valuable */}
        <GlassCard title="Most Valuable">
          {initBusy && loading ? (
            <Text style={{ color: t.colors.subtext }}>Loading…</Text>
          ) : mostValuable.length === 0 ? (
            <Text style={{ color: t.colors.subtext }}>
              Once you add cards, your top value holdings will show here.
            </Text>
          ) : (
            <View style={{ gap: t.space.sm }}>
              {mostValuable.map((it) => (
                <Pressable
                  key={it.card_id}
                  onPress={() => openDetail(it)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
                    <CardThumb card_id={it.card_id} name={it.name} set_name={it.set_name} />
                    <View style={{ marginLeft: t.space.sm, flex: 1 }}>
                      <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
                        {it.name}
                      </Text>
                      <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>
                        x{it.quantity} @ ${it.price.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                    ${it.value.toFixed(2)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </GlassCard>

        {/* Multiples */}
        <GlassCard title="You Own Multiples">
          {initBusy && loading ? (
            <Text style={{ color: t.colors.subtext }}>Loading…</Text>
          ) : multiples.length === 0 ? (
            <Text style={{ color: t.colors.subtext }}>
              When you have multiple copies, they’ll appear here.
            </Text>
          ) : (
            <View style={{ gap: t.space.sm }}>
              {multiples.map((it) => (
                <Pressable
                  key={it.card_id}
                  onPress={() => openDetail(it)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 8 }}>
                    <CardThumb card_id={it.card_id} name={it.name} set_name={it.set_name} />
                    <View style={{ marginLeft: t.space.sm, flex: 1 }}>
                      <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
                        {it.name}
                      </Text>
                      <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>
                        x{it.quantity} • ${it.price.toFixed(2)} ea.
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                    ${it.value.toFixed(2)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </GlassCard>
      </ScrollView>

      {/* Detail Modal */}
      <Modal visible={detailOpen} transparent animationType="fade" onRequestClose={() => setDetailOpen(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            padding: t.space.lg,
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              backgroundColor: t.colors.panel,
              borderColor: t.colors.border,
              borderWidth: 1,
              borderRadius: t.radii.lg,
              padding: t.space.lg,
            }}
          >
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: t.text.lg }}>
              {detailItem?.name ?? 'Card Detail'}
            </Text>
            <Text style={{ color: t.colors.subtext, marginTop: 4 }}>
              {detailItem?.set_name}
              {detailItem?.finish ? ` • ${detailItem.finish}` : ''} • x
              {detailItem?.quantity ?? '-'}
            </Text>
            <View style={{ marginTop: t.space.md }}>
              <Sparkline points={detailPoints} />
            </View>
            <Pressable
              onPress={() => setDetailOpen(false)}
              style={{
                alignSelf: 'flex-end',
                marginTop: t.space.lg,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderColor: t.colors.border,
                borderWidth: 1,
                borderRadius: t.radii.md,
              }}
            >
              <Text style={{ color: t.colors.text }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
