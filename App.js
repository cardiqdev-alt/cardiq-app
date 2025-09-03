// App.js
import React, { useMemo, useState, useEffect } from 'react';
import { SafeAreaView, View, Text, Pressable, StatusBar, Modal, Switch } from 'react-native';

import HomeScreen from './features/home/HomeScreen';
import CardSearchScreen from './features/search/CardSearchScreen';
import WatchlistScreen from './features/watchlist/WatchlistScreen';
import SmartAssistantScreen from './features/assistant/SmartAssistantScreen';
import ScannerShowcase from './features/scanner/ScannerShowcase';
import AchievementsScreen from './features/achievements/AchievementsScreen';

import FriendlyErrorBoundary from './components/FriendlyErrorBoundary';
import { enableDemo, resetDemo, isDemoEnabled } from './services/demo';
import { t } from './theme/tokens';

function TabBar({ tab, setTab }) {
  const tabs = useMemo(
    () => [
      { key: 'home', label: 'Home' },
      { key: 'cardsearch', label: 'Card Search' },
      { key: 'watchlist', label: 'Watchlist' },
      { key: 'scanner', label: 'Scanner' },
      { key: 'assistant', label: 'Smart Assistant' },
      { key: 'achievements', label: 'Achievements' },
    ],
    []
  );

  return (
    <View
      style={{
        flexDirection: 'row',
        borderTopWidth: 1,
        borderColor: t.colors.border,
        backgroundColor: t.colors.glass,
        paddingHorizontal: t.space.sm,
        paddingVertical: t.space.sm,
      }}
    >
      {tabs.map((tItem) => {
        const active = tab === tItem.key;
        return (
          <Pressable
            key={tItem.key}
            onPress={() => setTab(tItem.key)}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: 10,
              marginHorizontal: 4,
              borderRadius: t.radii.md,
              backgroundColor: active ? '#111B36' : 'transparent',
              borderWidth: 1,
              borderColor: active ? t.colors.border : 'transparent',
            }}
          >
            <Text
              style={{
                color: active ? t.colors.text : t.colors.subtext,
                fontWeight: active ? '800' : '600',
              }}
            >
              {tItem.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function App() {
  const [tab, setTab] = useState('home');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [demoOn, setDemoOn] = useState(false);

  useEffect(() => {
    (async () => setDemoOn(await isDemoEnabled()))();
  }, []);

  const Screen = (() => {
    switch (tab) {
      case 'home':
        return <HomeScreen />;
      case 'cardsearch':
        return <CardSearchScreen />;
      case 'watchlist':
        return <WatchlistScreen />;
      case 'scanner':
        return <ScannerShowcase />;
      case 'assistant':
        return <SmartAssistantScreen />;
      case 'achievements':
        return <AchievementsScreen />;
      default:
        return <HomeScreen />;
    }
  })();

  const handleToggleDemo = async () => {
    if (demoOn) {
      await resetDemo();
      setDemoOn(false);
    } else {
      await enableDemo();
      setDemoOn(true);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View
        style={{
          paddingHorizontal: t.space.lg,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: t.colors.border,
          backgroundColor: t.colors.glass,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View>
          <Text style={{ color: t.colors.text, fontSize: t.text.lg, fontWeight: '900' }}>CardIQ</Text>
          <Text style={{ color: t.colors.subtext, marginTop: 2 }}>Track. Scout. Win the flip.</Text>
        </View>
        <Pressable
          onPress={() => setSettingsOpen(true)}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderColor: t.colors.border,
            borderRadius: t.radii.md,
          }}
        >
          <Text style={{ color: t.colors.text, fontWeight: '800' }}>Settings</Text>
        </Pressable>
      </View>

      {/* Body */}
      <FriendlyErrorBoundary>
        <View style={{ flex: 1 }}>{Screen}</View>
      </FriendlyErrorBoundary>

      {/* Tabs */}
      <TabBar tab={tab} setTab={setTab} />

      {/* Settings modal */}
      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            padding: t.space.lg,
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              backgroundColor: t.colors.panel,
              borderColor: t.colors.border,
              borderWidth: 1,
              borderRadius: t.radii.lg,
              padding: t.space.lg,
            }}
          >
            <Text style={{ color: t.colors.text, fontWeight: '900', fontSize: t.text.lg }}>
              Settings
            </Text>

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: t.space.md,
              }}
            >
              <Text style={{ color: t.colors.text }}>Demo Mode</Text>
              <Switch value={demoOn} onValueChange={handleToggleDemo} />
            </View>

            <Text style={{ color: t.colors.subtext, marginTop: t.space.sm }}>
              More options coming soon (theme, alerts, privacy).
            </Text>

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: t.space.sm,
                marginTop: t.space.lg,
              }}
            >
              <Pressable
                onPress={() => setSettingsOpen(false)}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderWidth: 1,
                  borderColor: t.colors.border,
                  borderRadius: t.radii.md,
                }}
              >
                <Text style={{ color: t.colors.text, fontWeight: '800' }}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
