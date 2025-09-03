// components/HeroHeader.js
import React from 'react';
import { View, Text } from 'react-native';
import { colors } from '../theme/colors';

export default function HeroHeader({ title='Total', value='—', deltaPct=null }) {
  const positive = typeof deltaPct === 'number' && deltaPct >= 0;
  const negative = typeof deltaPct === 'number' && deltaPct < 0;

  return (
    <View style={{
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16
    }}>
      <Text style={{ color: colors.subtext, fontSize: 12 }}>{title}</Text>
      <View style={{ height: 6 }} />
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }}>{value}</Text>
      {typeof deltaPct === 'number' ? (
        <Text style={{
          marginTop: 6,
          fontWeight: '700',
          color: positive ? '#7AF8A0' : (negative ? '#FF9AA2' : colors.subtext)
        }}>
          {positive ? '▲' : (negative ? '▼' : '•')} {deltaPct.toFixed(2)}%
        </Text>
      ) : null}
    </View>
  );
}
