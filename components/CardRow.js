
import React from "react";
import { View, Text } from "react-native";
import { Image } from "expo-image";
import { colors } from "../theme/colors";
import Sparkline from "./Sparkline";

export default function CardRow({ item, right, history }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, paddingVertical: 10, borderBottomColor: "#1a2140", borderBottomWidth: 1 }}>
      {item.image ? (
        <Image
          source={{ uri: item.image }}
          style={{ width: 56, height: 80, borderRadius: 8, backgroundColor: "#0f1424" }}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={{ width: 56, height: 80, borderRadius: 8, backgroundColor: "#0f1424" }} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: "600" }}>{item.name}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {item.set_name || item.setName || ""} {item.set ? `• ${String(item.set).toUpperCase()} ` : ""}
          {item.collector_number ? `• #${item.collector_number}` : ""}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
          {item.price != null ? <Text style={{ color: colors.subtext }}>${Number(item.price).toFixed(2)}</Text> : <View />}
          {history && history.length > 1 ? <Sparkline data={history} /> : null}
        </View>
      </View>
      {right ? <View style={{ alignItems: "flex-end", justifyContent: "center" }}>{right}</View> : null}
    </View>
  );
}
