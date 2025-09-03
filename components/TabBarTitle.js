// components/TopBarTitle.js
import React from 'react';
import { View, Text } from 'react-native';
import { colors } from '../theme/colors';

export default function TopBarTitle({ title='CardIQ', subtitle=null, right=null }) {
  return (
    <View style={{
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 10
    }}>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={{ color: colors.subtext, marginTop: 2, fontSize: 12 }}>{subtitle}</Text>
      ) : null}
      {right}
    </View>
  );
}
