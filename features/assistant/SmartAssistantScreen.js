// features/assistant/SmartAssistantScreen.js
import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView } from 'react-native';
import GlassCard from '../../components/GlassCard';
import Chip from '../../components/Chip';
import { t } from '../../theme/tokens';

export default function SmartAssistantScreen() {
  const [q, setQ] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I’m CardIQ Smart Assistant. Ask about your portfolio, rules, events, or buy/sell ideas.',
    },
  ]);

  const quick = [
    'What’s my total collection value?',
    'Should I sell Ragavan now?',
    'Explain ward vs hexproof.',
    'Biggest event this weekend?',
    'Top 3 buys under $20?',
  ];

  const ask = (text) => {
    const userText = text ?? q;
    if (!userText.trim()) return;
    setMessages((m) => [...m, { role: 'user', text: userText }]);
    const demoReply =
      userText.toLowerCase().includes('sell')
        ? 'Based on 30d momentum and your holdings, consider trimming 1–2 copies if you want to de-risk. Otherwise, hold.'
        : userText.toLowerCase().includes('value')
        ? 'Your portfolio is trending up ~3.4% over 30d. Top positions: Ragavan, Solitude, Sheoldred.'
        : userText.toLowerCase().includes('event')
        ? 'Modern RCQ season is heating up. Expect demand on MH2 staples and premium reprints.'
        : userText.toLowerCase().includes('rules')
        ? 'Ward forces an additional cost to target a permanent; hexproof prevents opponents from targeting it entirely.'
        : 'Here’s a directional view: prioritize liquidity (staples) and watch reprint windows. If buy-listing, bundle to improve offers.';
    setMessages((m) => [...m, { role: 'assistant', text: demoReply }]);
    setQ('');
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <GlassCard
          title="Smart Assistant"
          right={<Text style={{ color: t.colors.subtext }}>Demo</Text>}
          style={{ margin: t.space.lg, marginBottom: 0 }}
        >
          <Text style={{ color: t.colors.subtext }}>
            Ask about your <Text style={{ color: t.colors.text, fontWeight: '700' }}>portfolio</Text>,{' '}
            <Text style={{ color: t.colors.text, fontWeight: '700' }}>game rules</Text>,{' '}
            <Text style={{ color: t.colors.text, fontWeight: '700' }}>major events</Text>, and{' '}
            <Text style={{ color: t.colors.text, fontWeight: '700' }}>buy/sell recommendations</Text>. (Demo replies
            now; AI wiring later.)
          </Text>
        </GlassCard>

        <GlassCard title="Quick Questions" style={{ margin: t.space.lg, marginBottom: 0 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm }}>
            {quick.map((label) => (
              <Chip key={label} label={label} onPress={() => ask(label)} />
            ))}
          </View>
        </GlassCard>

        <GlassCard title="Chat" style={{ margin: t.space.lg, marginBottom: 0 }}>
          {messages.map((m, i) => (
            <View
              key={i}
              style={{
                marginBottom: t.space.sm,
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
              }}
            >
              <View
                style={{
                  backgroundColor: m.role === 'user' ? t.colors.glass : t.colors.panel,
                  borderColor: t.colors.border,
                  borderWidth: 1,
                  borderRadius: t.radii.md,
                  padding: t.space.sm,
                }}
              >
                <Text style={{ color: t.colors.text }}>{m.text}</Text>
              </View>
            </View>
          ))}
        </GlassCard>
      </ScrollView>

      {/* Composer */}
      <View
        style={{
          position: 'absolute',
          left: t.space.lg,
          right: t.space.lg,
          bottom: t.space.lg,
          backgroundColor: t.colors.glass,
          borderWidth: 1,
          borderColor: t.colors.border,
          borderRadius: t.radii.md,
          padding: t.space.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.space.sm,
        }}
      >
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Ask CardIQ…"
          placeholderTextColor={t.colors.subtext}
          style={{ color: t.colors.text, flex: 1 }}
        />
        <Pressable
          onPress={() => ask()}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 12,
            backgroundColor: t.colors.accent,
            borderRadius: t.radii.md,
          }}
        >
          <Text style={{ color: '#0B0F1A', fontWeight: '900' }}>Send</Text>
        </Pressable>
      </View>
    </View>
  );
}
