import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, TextInput, FlatList, Switch, Modal, Alert, ActivityIndicator, StyleSheet } from "react-native";
import { colors } from "../theme/colors";
import { FINISHES, pickDefaultFinish } from "../utils/cards";
import { scryfallSearchAutocomplete, scryfallNamedFuzzy, scryfallGetCardById } from "../services/scryfall";
import {
  listWatchItems,
  addWatchItem,
  removeWatchItem,
  updateWatchItem,
  setWatchItemActive,
  runPriceCheckNow,
  sendTestNotification,
} from "../services/alerts";

const Row = ({ children, style }) => <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, style]}>{children}</View>;

export default function WatchlistPanel() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

  // Add/Edit modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editId, setEditId] = useState(null);
  const [query, setQuery] = useState("");
  const [suggs, setSuggs] = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [availableFinishes, setAvailableFinishes] = useState(FINISHES);
  const [finish, setFinish] = useState("nonfoil");
  const [cmp, setCmp] = useState("<=");
  const [target, setTarget] = useState("");

  const refresh = async () => {
    const list = await listWatchItems();
    setItems(list);
  };
  useEffect(() => { refresh(); }, []);

  const doAutocomplete = useMemo(() => {
    let t;
    return async (q) => {
      setQuery(q);
      clearTimeout(t);
      if (!q || q.length < 2) { setSuggs([]); return; }
      t = setTimeout(async () => {
        try {
          const data = await scryfallSearchAutocomplete(q);
          setSuggs(data.slice(0, 12));
        } catch { setSuggs([]); }
      }, 200);
    };
  }, []);

  const openAdd = () => {
    setEditId(null);
    setModalVisible(true);
    setQuery("");
    setSuggs([]);
    setSelectedCard(null);
    setAvailableFinishes(FINISHES);
    setFinish("nonfoil");
    setCmp("<=");
    setTarget("");
  };

  const openEdit = async (it) => {
    setEditId(it.id);
    setModalVisible(true);
    setQuery(it.name);
    setSuggs([]);
    setSelectedCard(await scryfallGetCardById(it.scryfall_id));
    setAvailableFinishes(selectedCard?.finishes || FINISHES);
    setFinish(it.finish || "nonfoil");
    setCmp(it.comparator || "<=");
    setTarget(String(it.target ?? ""));
  };

  const saveItem = async () => {
    const price = parseFloat(String(target).replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(price) || price <= 0) {
      Alert.alert("Invalid target", "Enter a positive number (e.g., 2.50).");
      return;
    }

    try {
      setBusy(true);
      if (editId) {
        await updateWatchItem(editId, { comparator: cmp, target: price, finish });
      } else {
        if (!selectedCard?.id) {
          Alert.alert("Pick a card", "Search and choose a card first.");
          return;
        }
        await addWatchItem({
          scryfall_id: selectedCard.id,
          name: selectedCard.name,
          finish,
          comparator: cmp,
          target: price,
        });
      }
      setModalVisible(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async (id) => {
    await removeWatchItem(id);
    await refresh();
  };

  const toggleActive = async (id, active) => {
    await setWatchItemActive(id, active);
    await refresh();
  };

  const chooseSuggestion = async (name) => {
    setQuery(name);
    setSuggs([]);
    const card = await scryfallNamedFuzzy(name);
    setSelectedCard(card);
    const f = (card?.finishes || FINISHES);
    setAvailableFinishes(f);
    setFinish(pickDefaultFinish(card, "auto"));
  };

  return (
    <View style={{ marginTop: 12 }}>
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Watchlist</Text>

      {/* Actions */}
      <View style={{ height: 10 }} />
      <Row>
        <TouchableOpacity style={styles.primaryButton} onPress={openAdd}>
          <Text style={styles.primaryButtonText}>Add alert</Text>
        </TouchableOpacity>
        <View style={{ width: 8 }} />
        <TouchableOpacity style={[styles.cardBtn]} onPress={async () => { await runPriceCheckNow(); await refresh(); }}>
          <Text style={{ color: colors.subtext }}>Run price check now</Text>
        </TouchableOpacity>
      </Row>
      <View style={{ height: 8 }} />
      <TouchableOpacity style={[styles.cardBtn, { alignItems: "center" }]} onPress={async () => { await sendTestNotification(); }}>
        <Text style={{ color: colors.subtext }}>Send test notification</Text>
      </TouchableOpacity>

      {/* List */}
      <View style={{ height: 12 }} />
      <FlatList
        data={items}
        keyExtractor={(it) => it.id}
        ListEmptyComponent={() => (
          <View style={[styles.cardBox, { alignItems: "center" }]}>
            <Text style={{ color: colors.subtext }}>No alerts yet. Tap â€œAdd alertâ€.</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={[styles.cardBox, { marginBottom: 10 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.text, fontWeight: "700" }}>{item.name}</Text>
              <Row style={{ gap: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>Active</Text>
                <Switch value={item.active !== false} onValueChange={(v) => toggleActive(item.id, v)} />
              </Row>
            </View>

            <View style={{ height: 6 }} />
            <Text style={{ color: colors.subtext, fontSize: 12 }}>
              Finish: {item.finish || "nonfoil"} â€¢ Rule: price {item.comparator} ${Number(item.target).toFixed(2)}
            </Text>
            {typeof item.lastPrice === "number" && (
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Last price: ${item.lastPrice.toFixed(2)} {item.lastNotifiedAt ? `â€¢ Last hit: ${new Date(item.lastNotifiedAt).toLocaleString()}` : ""}
              </Text>
            )}

            <View style={{ height: 8 }} />
            <Row style={{ gap: 8 }}>
              <TouchableOpacity style={[styles.cardBtn, { flex: 1 }]} onPress={() => openEdit(item)}>
                <Text style={{ color: colors.subtext, textAlign: "center" }}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.cardBtn, { flex: 1 }]} onPress={() => removeItem(item.id)}>
                <Text style={{ color: "#ff9aa2", textAlign: "center" }}>Delete</Text>
              </TouchableOpacity>
            </Row>
          </View>
        )}
      />

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 18 }}>{editId ? "Edit alert" : "Add alert"}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={{ color: colors.accent }}>Close</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 14 }} />

          {/* Search (Add) / Title (Edit) */}
          {!editId ? (
            <>
              <Text style={{ color: colors.subtext, marginBottom: 6 }}>Search card</Text>
              <TextInput
                placeholder="Card nameâ€¦"
                placeholderTextColor={colors.muted}
                value={query}
                onChangeText={doAutocomplete}
                style={styles.input}
              />
              {suggs.length > 0 && (
                <View style={[styles.cardBox, { marginTop: 8, padding: 0 }]}>
                  <FlatList
                    data={suggs}
                    keyExtractor={(it, i) => it + i}
                    renderItem={({ item }) => (
                      <TouchableOpacity onPress={() => chooseSuggestion(item)} style={{ paddingVertical: 10, paddingHorizontal: 12, borderBottomColor: "#1a2140", borderBottomWidth: 1 }}>
                        <Text style={{ color: colors.text }}>{item}</Text>
                      </TouchableOpacity>
                    )}
                  />
                </View>
              )}
            </>
          ) : (
            <Text style={{ color: colors.text, fontWeight: "600" }}>{query}</Text>
          )}

          <View style={{ height: 12 }} />

          {/* Finish */}
          <Text style={{ color: colors.subtext, marginBottom: 6 }}>Finish</Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {availableFinishes.map((f) => (
              <TouchableOpacity key={f} onPress={() => setFinish(f)} style={[styles.chip, finish === f && { backgroundColor: colors.accentBg, borderColor: colors.accentBorder }]}>
                <Text style={[styles.chipText, finish === f && { color: colors.text }]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ height: 12 }} />

          {/* Comparator + Target */}
          <Text style={{ color: colors.subtext, marginBottom: 6 }}>Rule</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {["<=", ">="].map((op) => (
              <TouchableOpacity key={op} onPress={() => setCmp(op)} style={[styles.chip, cmp === op && { backgroundColor: colors.accentBg, borderColor: colors.accentBorder }]}>
                <Text style={[styles.chipText, cmp === op && { color: colors.text }]}>{op}</Text>
              </TouchableOpacity>
            ))}
            <TextInput
              keyboardType="decimal-pad"
              value={target}
              onChangeText={(t) => setTarget(t.replace(/[^0-9.]/g, ""))}
              placeholder="Target (e.g. 2.50)"
              placeholderTextColor={colors.muted}
              style={[styles.input, { flex: 1 }]}
            />
          </View>

          <View style={{ height: 16 }} />
          <TouchableOpacity style={styles.primaryButton} onPress={saveItem} disabled={busy}>
            {busy ? <ActivityIndicator /> : <Text style={styles.primaryButtonText}>{editId ? "Save changes" : "Add alert"}</Text>}
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  cardBox: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 14 },
  input: { backgroundColor: "#0f1424", borderColor: colors.border, borderWidth: 1, borderRadius: 12, color: colors.text, paddingHorizontal: 12, paddingVertical: 10 },
  chip: { borderWidth: 1, borderColor: colors.accentBg, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  chipText: { color: colors.subtext },
  primaryButton: { backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, alignItems: "center", paddingHorizontal: 16 },
  primaryButtonText: { color: "#fff", fontWeight: "700" },
  cardBtn: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
});
