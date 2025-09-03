import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, FlatList } from "react-native";
import { colors } from "../../theme/colors";
import { storage, STORAGE } from "../../services/storage";
import { addWatchItem } from "../../services/alerts";
import CardRow from "../../components/CardRow";

const isNumber = (x) => Number.isFinite(typeof x === "string" ? parseFloat(x) : x);

export default function CoachScreen() {
  const [collection, setCollection] = useState([]);
  const [watch, setWatch] = useState([]);

  useEffect(() => {
    (async () => {
      setCollection(await storage.get(STORAGE.collection, []));
      setWatch(await storage.get(STORAGE.watchlist, []));
    })();
  }, []);

  const tips = useMemo(() => {
    const watchIds = new Set(watch.map(w => w.scryfall_id));
    const noAlerts = (collection || []).filter(c => !watchIds.has(c.scryfall_id)).slice(0, 10);

    const stale = (watch || []).filter(w => {
      const t = w.lastNotifiedAt ? new Date(w.lastNotifiedAt).getTime() : 0;
      return !t || (Date.now() - t) > 14*24*3600*1000;
    });

    const close = (watch || []).filter(w => {
      if (!isNumber(w.lastPrice)) return false;
      const price = Number(w.lastPrice);
      if (w.comparator && isNumber(w.target)) {
        const tgt = Number(w.target);
        const pct = Math.abs(price - tgt) / Math.max(tgt, 0.01);
        return pct <= 0.05;
      }
      return false;
    });

    return { noAlerts, stale, close };
  }, [collection, watch]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700" }}>Coach</Text>

      <View style={{ height: 10 }} />
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Cards without alerts</Text>
      <FlatList
        data={tips.noAlerts}
        keyExtractor={(it) => it.id}
        renderItem={({ item }) => (
          <CardRow
            item={{
              name: item.name,
              set_name: item.set_name,
              set: item.set,
              collector_number: item.collector_number,
              image: item.image,
              price: (() => {
                const key = item.chosen_finish === "foil" ? "usd_foil" : (item.chosen_finish === "etched" ? "usd_etched" : "usd");
                const p = item.prices?.[key] ?? item.prices?.usd ?? item.prices?.usd_foil ?? item.prices?.usd_etched;
                return p ? parseFloat(p) : null;
              })(),
            }}
            right={
              <TouchableOpacity
                onPress={async () => {
                  await addWatchItem({ scryfall_id: item.scryfall_id, name: item.name, finish: item.chosen_finish || "nonfoil", comparator: "<=", target: 2.5 });
                  const wl = await storage.get(STORAGE.watchlist, []);
                  setWatch(wl);
                }}
              >
                <Text style={{ color: colors.accent }}>Add alert</Text>
              </TouchableOpacity>
            }
          />
        )}
        ListEmptyComponent={<Text style={{ color: colors.subtext, marginTop: 8 }}>All set — every card in your collection already has an alert.</Text>}
      />

      <View style={{ height: 16 }} />
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Stale alerts (no hits in 14d)</Text>
      <FlatList
        data={tips.stale}
        keyExtractor={(it) => it.id}
        renderItem={({ item }) => (
          <CardRow
            item={{ name: item.name, image: null, set_name: "", price: item.lastPrice }}
            right={<Text style={{ color: colors.subtext, fontSize: 12 }}>{item.comparator && item.target != null ? `${item.comparator} $${Number(item.target).toFixed(2)}` : ""}</Text>}
          />
        )}
        ListEmptyComponent={<Text style={{ color: colors.subtext, marginTop: 8 }}>No stale alerts right now.</Text>}
      />

      <View style={{ height: 16 }} />
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Very close to target (≤5%)</Text>
      <FlatList
        data={tips.close}
        keyExtractor={(it) => it.id}
        renderItem={({ item }) => (
          <CardRow
            item={{ name: item.name, image: null, set_name: "", price: item.lastPrice }}
            right={<Text style={{ color: colors.subtext, fontSize: 12 }}>{item.comparator && item.target != null ? `${item.comparator} $${Number(item.target).toFixed(2)}` : ""}</Text>}
          />
        )}
        ListEmptyComponent={<Text style={{ color: colors.subtext, marginTop: 8 }}>Nothing close yet.</Text>}
      />
    </View>
  );
}
