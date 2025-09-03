// features/scanner/ScannerShowcase.js
import React, { useState } from 'react';
import { View, Text, Pressable, Switch, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import GlassCard from '../../components/GlassCard';
import CTAButton from '../../components/CTAButton';
import { t } from '../../theme/tokens';

export default function ScannerShowcase() {
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState([]);
  const [cfOn, setCfOn] = useState(false);
  const [gradeOn, setGradeOn] = useState(false);

  const bumpScanCounter = async () => {
    const key = '@CardIQ/stats_scans';
    try {
      const raw = await AsyncStorage.getItem(key);
      const n = Number(raw || 0) + 1;
      await AsyncStorage.setItem(key, String(n));
    } catch {}
  };

  const startDemoScan = async () => {
    setScanning(true);
    setResults([]);
    setTimeout(async () => {
      setResults([
        { id: 'c_ragavan', name: 'Ragavan, Nimble Pilferer', set_name: 'MH2', qty: 1 },
        { id: 'c_solitude', name: 'Solitude', set_name: 'MH2', qty: 2 },
        { id: 'c_ring', name: 'The One Ring', set_name: 'LTR', qty: 1 },
      ]);
      setScanning(false);
      await bumpScanCounter();
    }, 900);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <GlassCard title="AI Multi-Card Scanner" right={<Text style={{ color: t.colors.subtext }}>Demo</Text>} style={{ margin: t.space.lg, marginBottom: 0 }}>
        <Text style={{ color: t.colors.subtext }}>
          Fast, multi-card recognition with on-device AI. Future: <Text style={{ color: t.colors.text, fontWeight: '800' }}>Counterfeit check</Text> &{' '}
          <Text style={{ color: t.colors.text, fontWeight: '800' }}>First-pass slab grader</Text>.
        </Text>

        {/* Camera frame mock */}
        <View
          style={{
            marginTop: t.space.md,
            height: 220,
            borderRadius: t.radii.lg,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: t.colors.border,
            backgroundColor: t.colors.glass,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: t.colors.subtext }}>{scanning ? 'Scanning…' : 'Place multiple cards in frame'}</Text>
        </View>

        {/* Future toggles */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: t.space.md,
          }}
        >
          <Text style={{ color: t.colors.text, fontWeight: '700' }}>Counterfeit Check (soon)</Text>
          <Switch value={cfOn} onValueChange={setCfOn} disabled />
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: t.space.sm,
          }}
        >
          <Text style={{ color: t.colors.text, fontWeight: '700' }}>Grade Precheck (soon)</Text>
          <Switch value={gradeOn} onValueChange={setGradeOn} disabled />
        </View>

        <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.md }}>
          <CTAButton title={scanning ? 'Scanning…' : 'Start Demo Scan'} onPress={startDemoScan} />
          <CTAButton title="Clear" variant="secondary" onPress={() => setResults([])} />
        </View>
      </GlassCard>

      <GlassCard title="Detected Cards" style={{ margin: t.space.lg, marginBottom: 0 }}>
        {results.length === 0 ? (
          <Text style={{ color: t.colors.subtext }}>No detections yet.</Text>
        ) : (
          <View style={{ gap: t.space.sm }}>
            {results.map((r) => (
              <View
                key={r.id}
                style={{
                  backgroundColor: t.colors.glass,
                  borderWidth: 1,
                  borderColor: t.colors.border,
                  borderRadius: t.radii.md,
                  padding: t.space.sm,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <View>
                  <Text style={{ color: t.colors.text, fontWeight: '700' }}>{r.name}</Text>
                  <Text style={{ color: t.colors.subtext, marginTop: 2 }}>{r.set_name}</Text>
                </View>
                <Text style={{ color: t.colors.text, fontWeight: '900' }}>x{r.qty}</Text>
              </View>
            ))}
          </View>
        )}
        {results.length > 0 ? (
          <Text style={{ color: t.colors.subtext, marginTop: t.space.sm }}>
            Next: confirm finishes/conditions → add to collection → optional <Text style={{ color: t.colors.text }}>counterfeit</Text> &{' '}
            <Text style={{ color: t.colors.text }}>grade</Text> checks.
          </Text>
        ) : null}
      </GlassCard>
    </ScrollView>
  );
}
