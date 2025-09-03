import React, { useEffect, useState } from "react";
import { SafeAreaView, View, Text, TouchableOpacity, Switch, StyleSheet } from "react-native";
import * as Notifications from "expo-notifications";
import { colors } from "../../theme/colors";
import { FINISHES } from "../../utils/cards";

export default function WelcomeScreen({ onDone, preferredFinishDefault = "auto", enableBgAlertsDefault = true }) {
  const [preferredFinish, setPreferredFinish] = useState(preferredFinishDefault);
  const [alertsEnabled, setAlertsEnabled] = useState(enableBgAlertsDefault);
  const [notifStatus, setNotifStatus] = useState("unknown");

  useEffect(() => {
    (async () => {
      const perms = await Notifications.getPermissionsAsync();
      setNotifStatus(perms.status);
    })();
  }, []);

  const requestNotifications = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    setNotifStatus(status);
  };

  const complete = () => {
    onDone?.({ preferredFinish, alertsEnabled, notifications: notifStatus });
  };

  return (
    <SafeAreaView style={styles.wrapper}>
      <View style={{ gap: 16 }}>
        <Text style={styles.title}>Welcome to CardIQ</Text>
        <Text style={styles.sub}>Track values, set price alerts, and add cards fast. Quick setup below.</Text>

        <View style={styles.card}>
          <Text style={styles.section}>Preferred Finish</Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            {["auto", ...FINISHES].map((v) => (
              <TouchableOpacity
                key={v}
                onPress={() => setPreferredFinish(v)}
                style={[styles.chip, preferredFinish === v && styles.chipActive]}
              >
                <Text style={[styles.chipText, preferredFinish === v && styles.chipTextActive]}>{v}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.card, { gap: 10 }]}>
          <Text style={styles.section}>Background Price Alerts</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={styles.sub}>Enable alerts for watchlist targets</Text>
            <Switch value={alertsEnabled} onValueChange={setAlertsEnabled} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={styles.small}>
              Notifications: {notifStatus === "granted" ? "Enabled" : notifStatus === "denied" ? "Denied" : "Not requested"}
            </Text>
            {notifStatus !== "granted" && (
              <TouchableOpacity onPress={requestNotifications}>
                <Text style={styles.link}>Allow Notifications</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <TouchableOpacity style={styles.primary} onPress={complete}>
          <Text style={styles.primaryText}>Get Started</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  title: { fontSize: 24, fontWeight: "700", color: colors.text },
  sub: { color: colors.subtext },
  section: { color: colors.text, fontWeight: "700", fontSize: 16 },
  small: { color: colors.muted, fontSize: 12 },
  link: { color: colors.accent },
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 14 },
  chip: { borderWidth: 1, borderColor: colors.accentBg, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  chipActive: { backgroundColor: colors.accentBg, borderColor: colors.accentBorder },
  chipText: { color: colors.subtext },
  chipTextActive: { color: colors.text },
  primary: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  primaryText: { color: "#fff", fontWeight: "700" },
});
