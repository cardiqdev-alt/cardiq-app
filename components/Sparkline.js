// components/Sparkline.js
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { colors } from '../theme/colors';

export default function Sparkline({ data=[], width=96, height=32, bars=24, glow=false }) {
  // Accept either [{price: number}, ...] or [number, ...]
  const values = useMemo(() => {
    const arr = Array.isArray(data) ? data.slice(0, bars) : [];
    const nums = arr.map(d => {
      const v = typeof d === 'number' ? d : (typeof d?.price === 'number' ? d.price : Number(d?.price));
      return Number.isFinite(v) ? v : 0;
    });
    if (nums.length === 0) return [];
    const max = Math.max(...nums);
    const min = Math.min(...nums);
    const span = Math.max(1e-9, max - min);
    return nums.map(n => (n - min) / span); // 0..1
  }, [data, bars]);

  const barW = Math.max(1, Math.floor(width / Math.max(1, values.length || bars)) - 1);

  return (
    <View style={{ width, height, backgroundColor: '#0f1424', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: glow ? 'rgba(122,248,160,0.35)' : colors.border }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end' }}>
        {values.map((v, i) => (
          <View
            key={i}
            style={{
              width: barW,
              height: Math.max(2, Math.round(v * height)),
              backgroundColor: glow ? '#7AF8A0' : '#93a4d8',
              marginRight: 1
            }}
          />
        ))}
      </View>
    </View>
  );
}
