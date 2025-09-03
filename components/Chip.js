// components/Chip.js
import React from 'react';
import { Pressable, Text } from 'react-native';
import { t } from '../theme/tokens';

export default function Chip({ label, active = false, onPress, style, disabled }) {
  const bg = active ? '#111B36' : 'transparent';
  const color = active ? t.colors.text : t.colors.subtext;
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          paddingVertical: 6,
          paddingHorizontal: 10,
          borderRadius: t.radii.pill,
          borderWidth: 1,
          borderColor: t.colors.border,
          backgroundColor: bg,
          opacity: disabled ? t.opacity.disabled : 1,
        },
        style,
      ]}
    >
      <Text style={{ color, fontWeight: active ? '700' : '600', fontSize: t.text.sm }}>
        {label}
      </Text>
    </Pressable>
  );
}
