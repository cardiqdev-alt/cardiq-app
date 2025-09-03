
import React, { useState } from "react";
import { View, Text, TouchableOpacity, TextInput, Modal, ActivityIndicator } from "react-native";
import { colors } from "../theme/colors";
import { storage, STORAGE } from "../services/storage";
import { exportCollectionCSV, importCollectionCSV } from "../services/csv";
import { importDecklist } from "../services/decklist";

export default function CollectionTools({ onChanged }) {
  const [deckModal, setDeckModal] = useState(false);
  const [deckText, setDeckText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const addCardRecord = async (card, qty) => {
    const chosen_finish = (card.finishes || []).includes("nonfoil") ? "nonfoil" : (card.finishes?.[0] || "nonfoil");
    const record = {
      id: `${card.id}-${chosen_finish}-${Date.now()}`,
      scryfall_id: card.id,
      name: card.name,
      set: card.set,
      set_name: card.set_name,
      collector_number: card.collector_number,
      rarity: card.rarity,
      finishes: card.finishes,
      chosen_finish,
      image:
        card.image_uris?.normal ||
        card.image_uris?.large ||
        card.card_faces?.[0]?.image_uris?.normal ||
        null,
      prices: card.prices || {},
      lang: card.lang || "en",
      date_added: new Date().toISOString(),
      qty: qty || 1,
    };
    const coll = await storage.get(STORAGE.collection, []);
    await storage.set(STORAGE.collection, [record, ...coll]);
  };

  const doExport = async () => {
    setBusy(true); setMsg("Exporting CSV…");
    try {
      const coll = await storage.get(STORAGE.collection, []);
      await exportCollectionCSV(coll);
    } finally {
      setBusy(false); setMsg("");
    }
  };

  const doImportCSV = async () => {
    setBusy(true); setMsg("Importing CSV…");
    try {
      const rows = await importCollectionCSV();
      if (!rows) return;
      const coll = await storage.get(STORAGE.collection, []);
      const seen = new Set(coll.map(c => `${c.scryfall_id}:${c.chosen_finish}:${c.notes || ""}`));
      const next = [...coll];
      for (const r of rows) {
        const key = `${r.scryfall_id}:${r.chosen_finish}:${r.notes || ""}`;
        if (!seen.has(key)) {
          next.unshift({ ...r, id: r.id || `${r.scryfall_id}-${r.chosen_finish}-${Date.now()}` });
          seen.add(key);
        }
      }
      await storage.set(STORAGE.collection, next);
      onChanged?.();
    } finally {
      setBusy(false); setMsg("");
    }
  };

  const doImportDeck = async () => {
    setBusy(true); setMsg("Importing decklist…");
    try {
      const { added, errors } = await importDecklist(deckText, addCardRecord);
      await onChanged?.();
      setMsg(`${added} cards added${errors.length ? `, ${errors.length} names not found` : ""}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginTop: 16, gap: 8 }}>
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Collection tools</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TouchableOpacity onPress={doExport} style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
          <Text style={{ color: colors.subtext }}>Export CSV</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={doImportCSV} style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
          <Text style={{ color: colors.subtext }}>Import CSV</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDeckModal(true)} style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
          <Text style={{ color: colors.subtext }}>Import Decklist</Text>
        </TouchableOpacity>
      </View>

      {busy ? <Text style={{ color: colors.muted }}>{msg}</Text> : null}

      <Modal visible={deckModal} animationType="slide" onRequestClose={() => setDeckModal(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>Paste decklist</Text>
          <View style={{ height: 10 }} />
          <TextInput
            multiline
            value={deckText}
            onChangeText={setDeckText}
            placeholder={"e.g.\n4 Lightning Bolt\n2 Goblin Guide\n1 Steam Vents"}
            placeholderTextColor={colors.muted}
            style={{ backgroundColor: "#0f1424", borderColor: colors.border, borderWidth: 1, borderRadius: 12, color: colors.text, padding: 12, height: 220, textAlignVertical: "top" }}
          />
          <View style={{ height: 12 }} />
          <TouchableOpacity onPress={doImportDeck} style={{ backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, alignItems: "center" }}>
            <Text style={{ color: "#fff", fontWeight: "700" }}>Import</Text>
          </TouchableOpacity>
          <View style={{ height: 10 }} />
          <TouchableOpacity onPress={() => setDeckModal(false)}>
            <Text style={{ color: colors.accent }}>Close</Text>
          </TouchableOpacity>
          {busy ? <ActivityIndicator style={{ marginTop: 12 }} /> : null}
          {msg ? <Text style={{ color: colors.subtext, marginTop: 8 }}>{msg}</Text> : null}
        </View>
      </Modal>
    </View>
  );
}
