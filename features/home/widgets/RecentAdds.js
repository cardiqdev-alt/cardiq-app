// features/home/widgets/RecentAdds.js (opens Card Detail)
import React, { useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import Tile from '../../../components/Tile';
import { colors } from '../../../theme/colors';
import { Image } from 'expo-image';

export default function RecentAdds({ collection=[], onOpenCard }) {
  const items = useMemo(() => {
    const arr = Array.isArray(collection) ? collection.slice() : [];
    arr.sort((a,b) => new Date(b.date_added || 0) - new Date(a.date_added || 0));
    return arr.slice(0, 8);
  }, [collection]);

  const Card = ({ item }) => (
    <TouchableOpacity onPress={() => onOpenCard?.(item)}>
      <View style={{ width: 140, marginRight: 10 }}>
        <View style={{ borderRadius: 12, overflow: 'hidden' }}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={{ width: 140, height: 192 }} contentFit="cover" transition={150} />
          ) : (
            <View style={{ width: 140, height: 192, backgroundColor: '#0f1424' }} />
          )}
          <View style={{ position: 'absolute', right: 6, top: 6, backgroundColor: 'rgba(11,15,26,0.82)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3, borderWidth: 1, borderColor: '#1a2140' }}>
            <Text style={{ color: '#7AF8A0', fontWeight: '700', fontSize: 12 }}>
              {(() => {
                const f = item.chosen_finish || 'nonfoil';
                const key = f === 'foil' ? 'usd_foil' : (f === 'etched' ? 'usd_etched' : 'usd');
                const v = item?.prices?.[key] ?? item?.prices?.usd ?? item?.prices?.usd_foil ?? item?.prices?.usd_etched;
                const n = typeof v === 'string' ? parseFloat(v) : v;
                return n > 0 ? `$${n.toFixed(2)}` : '—';
              })()}
            </Text>
          </View>
        </View>
        <Text style={{ color: colors.text, fontWeight: '600', marginTop: 6 }} numberOfLines={1}>{item.name}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
          {`${item.set_name || ''} \u2022 ${item.chosen_finish || ''}`}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <Tile>
      <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 8 }}>Recent Additions</Text>
      {items.length ? (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          renderItem={Card}
        />
      ) : (
        <Text style={{ color: colors.muted }}>No recent additions yet.</Text>
      )}
    </Tile>
  );
}
