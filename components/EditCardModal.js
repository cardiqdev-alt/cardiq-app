
import React, { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { colors } from "../theme/colors";

export default function EditCardModal({ visible, item, onClose, onSave }) {
  const [qty, setQty] = useState(String(item?.qty ?? 1));
  const [notes, setNotes] = useState(item?.notes || "");

  useEffect(() => {
    if (visible) {
      setQty(String(item?.qty ?? 1));
      setNotes(item?.notes || "");
    }
  }, [visible, item]);

  const save = () => {
    const q = parseInt(qty, 10);
    onSave?.({ qty: Number.isFinite(q) && q > 0 ? q : 1, notes });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>Edit card</Text>

        <View style={{ height: 14 }} />
        <Text style={s.label}>Quantity</Text>
        <TextInput
          keyboardType="number-pad"
          value={qty}
          onChangeText={setQty}
          style={s.input}
        />

        <View style={{ height: 12 }} />
        <Text style={s.label}>Notes</Text>
        <TextInput
          multiline
          value={notes}
          onChangeText={setNotes}
          placeholder="Condition, purchase price, location…"
          placeholderTextColor={colors.muted}
          style={[s.input, { height: 100, textAlignVertical: "top" }]}
        />

        <View style={{ height: 16 }} />
        <TouchableOpacity style={s.primary} onPress={save}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>Save</Text>
        </TouchableOpacity>

        <View style={{ height: 10 }} />
        <TouchableOpacity onPress={onClose}>
          <Text style={{ color: colors.accent }}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  input: { backgroundColor: "#0f1424", borderColor: colors.border, borderWidth: 1, borderRadius: 12, color: colors.text, paddingHorizontal: 12, paddingVertical: 10 },
  label: { color: colors.subtext, marginBottom: 6 },
  primary: { backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
});
