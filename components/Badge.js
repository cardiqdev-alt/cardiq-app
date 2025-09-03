// components/Badge.js
import React from 'react';
import { View, Text } from 'react-native';
import { t } from '../theme/tokens';

export default function Badge({ tone = 'muted', children, style }) {
  const map = {
    accent: t.colors.accent,
    up: t.colors.up,
    down: t.colors.down,
    muted: t.colors.border,
  };
  const bg = '#0F1528';
  const brd = map[tone] || t.colors.border;
  const col = tone === 'muted' ? t.colors.subtext : t.colors.text;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderColor: brd,
          borderWidth: 1,
          borderRadius: t.radii.pill,
          paddingVertical: 4,
          paddingHorizontal: 8,
        },
        style,
      ]}
    >
      <Text style={{ color: col, fontSize: t.text.xs, fontWeight: '700' }}>{children}</Text>
    </View>
  );
}
