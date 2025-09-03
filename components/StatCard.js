
import React from "react";
import { View, Text } from "react-native";
import { colors } from "../theme/colors";

export default function StatCard({ label, value, sub }) {
  return (
    <View style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 14, flex: 1 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700", marginTop: 4 }}>{value}</Text>
      {sub ? <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 4 }}>{sub}</Text> : null}
    </View>
  );
}
