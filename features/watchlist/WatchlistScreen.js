// features/watchlist/WatchlistScreen.js
import React, { useMemo, useState } from 'react';
import { View, Text } from 'react-native';
import GlassCard from '../../components/GlassCard';
import Chip from '../../components/Chip';
import { t } from '../../theme/tokens';

function rnd(n, d = 2) {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function makeDemoMarket(seed = Math.random()) {
  const names = [
    'Ragavan, Nimble Pilferer',
    'Solitude',
    'The One Ring',
    'Fable of the Mirror-Breaker',
    'Sheoldred, the Apocalypse',
    'Wrenn and Six',
    'Boseiju, Who Endures',
    'Leyline Binding',
    'Force of Negation',
    'Ledger Shredder',
  ];
  const mkRow = (name, up) => {
    const base = up ? 2 + Math.random() * 10 : -2 - Math.random() * 10;
    return { name, pct: rnd(base), price: rnd(5 + Math.random() * 65) };
  };
  const ups = Array.from({ length: 5 }, () => mkRow(pick(names), true));
  const downs = Array.from({ length: 5 }, () => mkRow(pick(names), false));
  const breadth = rnd(40 + Math.random() * 40);
  const turnover = rnd(12 + Math.random() * 25);
  const vol30 = rnd(3 + Math.random() * 7);
  const hotness = pick(['Standard', 'Modern', 'Pioneer', 'Commander']);
  return { ups, downs, breadth, turnover, vol30, hotness };
}

export default function WatchlistScreen() {
  const [nonce, setNonce] = useState(0);
  const market = useMemo(() => makeDemoMarket(nonce), [nonce]);

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg, paddingBottom: t.space.lg }}>
      <GlassCard
        title="Market Snapshot"
        right={<Chip label="Refresh (demo)" onPress={() => setNonce(nonce + 1)} />}
        style={{ margin: t.space.lg, marginBottom: 0 }}
      >
        <View style={{ flexDirection: 'row', gap: t.space.md, flexWrap: 'wrap' }}>
          <View
            style={{
              flexGrow: 1,
              minWidth: 140,
              backgroundColor: t.colors.glass,
              borderWidth: 1,
              borderColor: t.colors.border,
              borderRadius: t.radii.md,
              padding: t.space.md,
            }}
          >
            <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>Market Breadth</Text>
            <Text style={{ color: t.colors.text, fontWeight: '900', marginTop: 4 }}>
              {market.breadth}% green
            </Text>
          </View>
          <View
            style={{
              flexGrow: 1,
              minWidth: 140,
              backgroundColor: t.colors.glass,
              borderWidth: 1,
              borderColor: t.colors.border,
              borderRadius: t.radii.md,
              padding: t.space.md,
            }}
          >
            <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>Turnover</Text>
            <Text style={{ color: t.colors.text, fontWeight: '900', marginTop: 4 }}>
              {market.turnover}%
            </Text>
          </View>
          <View
            style={{
              flexGrow: 1,
              minWidth: 140,
              backgroundColor: t.colors.glass,
              borderWidth: 1,
              borderColor: t.colors.border,
              borderRadius: t.radii.md,
              padding: t.space.md,
            }}
          >
            <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>Avg 30d Vol</Text>
            <Text style={{ color: t.colors.text, fontWeight: '900', marginTop: 4 }}>
              {market.vol30}%
            </Text>
          </View>
          <View
            style={{
              flexGrow: 1,
              minWidth: 140,
              backgroundColor: t.colors.glass,
              borderWidth: 1,
              borderColor: t.colors.border,
              borderRadius: t.radii.md,
              padding: t.space.md,
            }}
          >
            <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>Hottest Format</Text>
            <Text style={{ color: t.colors.text, fontWeight: '900', marginTop: 4 }}>
              {market.hotness}
            </Text>
          </View>
        </View>

        <View style={{ marginTop: t.space.md, flexDirection: 'row', gap: t.space.md }}>
          {/* Ups */}
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.colors.text, fontWeight: '800', marginBottom: 6 }}>
              Top Movers ▲
            </Text>
            <View style={{ gap: 6 }}>
              {market.ups.map((r, i) => (
                <View
                  key={'u' + i}
                  style={{
                    backgroundColor: t.colors.glass,
                    borderWidth: 1,
                    borderColor: t.colors.border,
                    borderRadius: t.radii.md,
                    padding: t.space.sm,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flex: 1, paddingRight: t.space.sm }}>
                    <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
                      {r.name}
                    </Text>
                    <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>
                      ${r.price.toFixed(2)}
                    </Text>
                  </View>
                  <Text style={{ color: t.colors.up, fontWeight: '900' }}>+{r.pct}%</Text>
                </View>
              ))}
            </View>
          </View>
          {/* Downs */}
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.colors.text, fontWeight: '800', marginBottom: 6 }}>
              Top Shakers ▼
            </Text>
            <View style={{ gap: 6 }}>
              {market.downs.map((r, i) => (
                <View
                  key={'d' + i}
                  style={{
                    backgroundColor: t.colors.glass,
                    borderWidth: 1,
                    borderColor: t.colors.border,
                    borderRadius: t.radii.md,
                    padding: t.space.sm,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flex: 1, paddingRight: t.space.sm }}>
                    <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
                      {r.name}
                    </Text>
                    <Text style={{ color: t.colors.subtext, fontSize: t.text.xs }}>
                      ${r.price.toFixed(2)}
                    </Text>
                  </View>
                  <Text style={{ color: t.colors.down, fontWeight: '900' }}>{r.pct}%</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <Text style={{ color: t.colors.subtext, marginTop: t.space.md }}>
          Demo feed. Hook to your real market source later (TCGplayer, Scryfall, etc.).
        </Text>
      </GlassCard>
    </View>
  );
}
