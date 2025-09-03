// components/GlassCard.js
import React from 'react';
import { View, Text } from 'react-native';
import { t } from '../theme/tokens';

export default function GlassCard({ title, right, style, children }) {
  return (
    <View
      style={[
        {
          backgroundColor: t.colors.panel,
          borderColor: t.colors.border,
          borderWidth: 1,
          borderRadius: t.radii.lg,
          padding: t.space.md,
        },
        style,
      ]}
    >
      {(title || right) && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: t.space.sm,
          }}
        >
          {!!title && (
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: t.text.md }}>
              {title}
            </Text>
          )}
          {right || null}
        </View>
      )}
      {children}
    </View>
  );
}
