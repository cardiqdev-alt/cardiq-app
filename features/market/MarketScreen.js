import React, { useEffect, useState } from "react";
import { View, Text, FlatList, Image, ActivityIndicator } from "react-native";
import { colors } from "../../theme/colors";
import { getUpcomingSets, getRecentPrints } from "../../services/market";
import CardRow from "../../components/CardRow";

export default function MarketScreen() {
  const [loading, setLoading] = useState(true);
  const [sets, setSets] = useState([]);
  const [prints, setPrints] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [s, p] = await Promise.all([getUpcomingSets(8), getRecentPrints(24)]);
        setSets(s);
        setPrints(p);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700" }}>Market</Text>

      <View style={{ height: 10 }} />
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Upcoming Sets</Text>
      <FlatList
        horizontal
        data={sets}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{ paddingVertical: 8 }}
        ItemSeparatorComponent={() => <View style={{ width: 10 }} />}
        renderItem={({ item }) => (
          <View style={{ width: 220, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 12 }}>
            {item.icon_svg_uri ? <Image source={{ uri: item.icon_svg_uri }} style={{ width: 32, height: 32, marginBottom: 8 }} /> : null}
            <Text style={{ color: colors.text, fontWeight: "700" }}>{item.name}</Text>
            <Text style={{ color: colors.subtext, marginTop: 4 }}>{item.released_at ? `Releases ${item.released_at}` : "TBA"}</Text>
            <Text style={{ color: colors.muted, marginTop: 2, fontSize: 12 }}>{item.card_count} cards</Text>
          </View>
        )}
      />

      <View style={{ height: 16 }} />
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Recent Prints</Text>
      <FlatList
        data={prints}
        keyExtractor={(it) => it.id}
        renderItem={({ item }) => <CardRow item={item} />}
      />
    </View>
  );
}
