// components/CTAButton.js
import React from 'react';
import { Pressable, Text } from 'react-native';
import { t } from '../theme/tokens';

export default function CTAButton({ title, onPress, variant = 'primary', style, disabled }) {
  const primary = variant === 'primary';
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: t.radii.md,
          backgroundColor: primary ? t.colors.accent : 'transparent',
          borderWidth: primary ? 0 : 1,
          borderColor: t.colors.border,
          opacity: disabled ? t.opacity.disabled : 1,
        },
        style,
      ]}
    >
      <Text
        style={{
          color: primary ? '#0B0F1A' : t.colors.text,
          fontWeight: '900',
          fontSize: t.text.md,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
