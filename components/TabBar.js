// components/TabBar.js
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { colors } from '../theme/colors';
import { Home, Search, Camera, Package, LineChart, Settings, Bot } from 'lucide-react-native';

const NAV = [
  { key: 'dashboard', icon: Home, label: 'Home' },
  { key: 'search', icon: Search, label: 'Search' },
  { key: 'scan', icon: Camera, label: 'Scan', fab: true },
  { key: 'collection', icon: Package, label: 'Collection' },
  { key: 'market', icon: LineChart, label: 'Market' },
  { key: 'coach', icon: Bot, label: 'Coach' },
  { key: 'settings', icon: Settings, label: 'Settings' },
];

export default function TabBar({ value, onChange }) {
  const select = (key) => {
    if (typeof onChange === 'function') onChange(key);
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: colors.card,
        paddingBottom: 4,
        paddingTop: 6,
      }}
    >
      {NAV.map((t) => {
        const active = value === t.key;
        const Icon = t.icon;

        if (t.fab) {
          return (
            <View key={t.key} style={{ flex: 1, alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => select(t.key)}
                style={{
                  backgroundColor: colors.accent,
                  borderRadius: 999,
                  padding: 14,
                  width: 56,
                  height: 56,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: -22,
                  shadowColor: colors.accent,
                  shadowOpacity: 0.45,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 8 },
                  borderWidth: 2,
                  borderColor: 'rgba(255,255,255,0.15)',
                }}
              >
                <Icon size={24} color={'#0B0F1A'} />
              </TouchableOpacity>
              <Text style={{ color: colors.subtext, fontSize: 11, marginTop: 2 }}>{t.label}</Text>
            </View>
          );
        }

        return (
          <TouchableOpacity
            key={t.key}
            onPress={() => select(t.key)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 6 }}
          >
            <View
              style={{
                padding: 8,
                borderRadius: 12,
                backgroundColor: active ? 'rgba(122,248,160,0.08)' : 'transparent',
                borderWidth: active ? 1 : 0,
                borderColor: active ? 'rgba(122,248,160,0.25)' : 'transparent',
              }}
            >
              <Icon size={22} color={active ? colors.accent : colors.subtext} />
            </View>
            <Text
              style={{
                color: active ? colors.text : colors.subtext,
                fontSize: 11,
                fontWeight: active ? '700' : '500',
              }}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
