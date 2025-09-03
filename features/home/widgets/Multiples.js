// features/home/widgets/Multiples.js
import React, { useMemo } from 'react';
import { View, Text, FlatList } from 'react-native';
import Tile from '../../../components/Tile';
import { colors } from '../../../theme/colors';

function priceFor(c) {
  const finish = c.chosen_finish || 'nonfoil';
  const key = finish === 'foil' ? 'usd_foil' : (finish === 'etched' ? 'usd_etched' : 'usd');
  const v = c?.prices?.[key] ?? c?.prices?.usd ?? c?.prices?.usd_foil ?? c?.prices?.usd_etched;
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : 0;
}

function groupKey(c) {
  if (c.oracle_id) return `oid:${c.oracle_id}`;
  return `name:${(c.name || '').toLowerCase()}`;
}

export default function Multiples({ collection=[] }) {
  const groups = useMemo(() => {
    const map = new Map();
    for (const c of collection) {
      const k = groupKey(c);
      const val = priceFor(c) * (Number(c.qty || 1) || 1);
      if (!map.has(k)) {
        map.set(k, { name: c.name, totalQty: 0, totalValue: 0, variants: 0 });
      }
      const g = map.get(k);
      g.totalQty += Number(c.qty || 1) || 1;
      g.totalValue += val;
      g.variants += 1;
    }
    const arr = Array.from(map.values()).filter(g => g.totalQty > 1);
    arr.sort((a,b) => (b.totalQty - a.totalQty) || (b.totalValue - a.totalValue));
    return arr.slice(0, 12);
  }, [collection]);

  const Row = ({ item }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomColor: '#1a2140', borderBottomWidth: 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{item.name}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {`${item.totalQty} copies \u2022 ${item.variants} variant${item.variants>1?'s':''}`}
        </Text>
      </View>
      <Text style={{ color: colors.text, fontWeight: '700' }}>${item.totalValue.toFixed(2)}</Text>
    </View>
  );

  return (
    <Tile>
      <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 8 }}>You have multiples</Text>
      {groups.length ? (
        <FlatList data={groups} keyExtractor={(it, idx) => it.name + idx} renderItem={Row} />
      ) : (
        <Text style={{ color: colors.muted }}>No duplicates detected yet.</Text>
      )}
    </Tile>
  );
}
