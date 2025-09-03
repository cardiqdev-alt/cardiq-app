import React, { useEffect, useState } from "react";
import { Modal, View, Text, TouchableOpacity, FlatList, ActivityIndicator, Alert } from "react-native";
import { colors } from "../theme/colors";
import { scryfallNamedFuzzy } from "../services/scryfall";
import { FINISHES, pickDefaultFinish } from "../utils/cards";

export default function ConfirmScanModal({
  visible,
  name,
  preferredFinish = "auto",
  onClose,
  onAddAuto,
  onAddByPrint,
  onScanNext,
}) {
  const [step, setStep] = useState("confirm"); // confirm | choose
  const [loading, setLoading] = useState(false);
  const [prints, setPrints] = useState([]);
  const [selectedPrint, setSelectedPrint] = useState(null);
  const [selectedFinish, setSelectedFinish] = useState(preferredFinish);

  useEffect(() => {
    if (!visible) {
      setStep("confirm");
      setLoading(false);
      setPrints([]);
      setSelectedPrint(null);
      setSelectedFinish(preferredFinish);
    }
  }, [visible, preferredFinish]);

  const loadPrints = async () => {
    try {
      setLoading(true);
      const base = await scryfallNamedFuzzy(name);
      let next = base.prints_search_uri;
      const out = [];
      while (next && out.length < 175) {
        const r = await fetch(next).then((x) => x.json());
        out.push(...(r.data || []));
        next = r.has_more ? r.next_page : null;
      }
      setPrints(out);
      if (out[0]) {
        setSelectedPrint(out[0]);
        setSelectedFinish(pickDefaultFinish(out[0], preferredFinish));
      }
      setStep("choose");
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Could not load prints from Scryfall.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: colors.bg, padding: 16, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "85%" }}>
          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 18 }}>
              {step === "confirm" ? "Confirm card" : "Choose print & finish"}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={{ color: colors.accent }}>Close</Text>
            </TouchableOpacity>
          </View>

          {step === "confirm" ? (
            <View style={{ gap: 16 }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>{name}</Text>
              <View style={{ gap: 10 }}>
                <TouchableOpacity
                  style={{ backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, alignItems: "center" }}
                  onPress={() => onAddAuto?.(name, preferredFinish)}
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>
                    Add now {preferredFinish !== "auto" ? `(${preferredFinish})` : ""}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={{ borderWidth: 1, borderColor: colors.accentBg, paddingVertical: 12, borderRadius: 12, alignItems: "center" }} onPress={loadPrints}>
                  <Text style={{ color: colors.subtext, fontWeight: "600" }}>Choose print & finishâ€¦</Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />

              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity style={{ paddingVertical: 8, paddingHorizontal: 10 }} onPress={onScanNext}>
                  <Text style={{ color: colors.accent }}>Scan next</Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ paddingVertical: 8, paddingHorizontal: 10 }} onPress={onClose}>
                  <Text style={{ color: colors.accent }}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ gap: 12, flex: 1 }}>
              {loading ? (
                <View style={{ alignItems: "center", justifyContent: "center", flex: 1 }}>
                  <ActivityIndicator />
                  <Text style={{ color: "#cbd5ff", marginTop: 8 }}>Loading printsâ€¦</Text>
                </View>
              ) : (
                <>
                  <FlatList
                    data={prints}
                    keyExtractor={(it) => it.id}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedPrint(item);
                          setSelectedFinish(pickDefaultFinish(item, preferredFinish));
                        }}
                        style={{ flexDirection: "row", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#1a2140" }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: "600" }}>{item.name}</Text>
                          <Text style={{ color: colors.muted, fontSize: 12 }}>
                            {item.set_name} â€¢ {item.set?.toUpperCase?.()} â€¢ #{item.collector_number} â€¢ {item.rarity}
                          </Text>
                        </View>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>{(item.finishes || []).join(" / ")}</Text>
                      </TouchableOpacity>
                    )}
                    contentContainerStyle={{ paddingBottom: 8 }}
                    style={{ maxHeight: 280 }}
                  />

                  {/* Finish pills */}
                  <View style={{ gap: 8 }}>
                    <Text style={{ color: "#cbd5ff", fontWeight: "600" }}>Finish</Text>
                    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                      {FINISHES.map((f) => {
                        const disabled = !selectedPrint || !(selectedPrint.finishes || []).includes(f);
                        const active = !disabled && selectedFinish === f;
                        return (
                          <TouchableOpacity
                            key={f}
                            disabled={disabled}
                            onPress={() => setSelectedFinish(f)}
                            style={[
                              { borderWidth: 1, borderColor: colors.accentBg, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 },
                              active && { backgroundColor: colors.accentBg, borderColor: colors.accentBorder },
                              disabled && { opacity: 0.4 },
                            ]}
                          >
                            <Text
                              style={[
                                { color: colors.subtext },
                                active && { color: colors.text },
                                disabled && { color: colors.muted },
                              ]}
                            >
                              {f}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={{ gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      disabled={!selectedPrint}
                      onPress={() => onAddByPrint?.(selectedPrint, selectedFinish)}
                      style={[{ backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, alignItems: "center" }, !selectedPrint && { opacity: 0.6 }]}
                    >
                      <Text style={{ color: "#fff", fontWeight: "700" }}>Add selected print</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={{ borderWidth: 1, borderColor: colors.accentBg, paddingVertical: 12, borderRadius: 12, alignItems: "center" }} onPress={() => setStep("confirm")}>
                      <Text style={{ color: colors.subtext, fontWeight: "600" }}>Back</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ height: 1, backgroundColor: colors.border }} />

                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <TouchableOpacity style={{ paddingVertical: 8, paddingHorizontal: 10 }} onPress={onScanNext}>
                      <Text style={{ color: colors.accent }}>Scan next</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={{ paddingVertical: 8, paddingHorizontal: 10 }} onPress={onClose}>
                      <Text style={{ color: colors.accent }}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
