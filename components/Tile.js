// components/Tile.js
import React from 'react';
import { View } from 'react-native';
import { colors } from '../theme/colors';

export default function Tile({ children, style, glow=false }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: glow ? 'rgba(122,248,160,0.35)' : colors.border,
          borderRadius: 16,
          padding: 14
        },
        style
      ]}
    >
      {children}
    </View>
  );
}
