import React, { useRef, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { colors } from "../../theme/colors";

export default function ScannerView({ onClose, onRecognize }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const camRef = useRef(null);

  if (!permission?.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: 20 }}>
        <Text style={{ color: colors.text, textAlign: "center", marginBottom: 12 }}>
          We need camera access to scan cards.
        </Text>
        <TouchableOpacity style={{ backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 14, paddingHorizontal: 16 }} onPress={requestPermission}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ marginTop: 10 }} onPress={onClose}>
          <Text style={{ color: colors.accent }}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const snap = async () => {
    if (!camRef.current || busy) return;
    try {
      setBusy(true);
      const shot = await camRef.current.takePictureAsync({ quality: 0.9, skipProcessing: true });
      const img = await ImageManipulator.manipulateAsync(
        shot.uri,
        [{ resize: { width: 1200 } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
      );
      await onRecognize?.(img.uri);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <CameraView ref={camRef} style={{ flex: 1 }} facing="back" mode="picture" enableTorch={torch}>
        {/* overlay frame */}
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: "78%", height: "52%", borderColor: "rgba(255,255,255,0.85)", borderWidth: 2, borderRadius: 12 }} />
        </View>

        {/* top bar */}
        <View style={{ position: "absolute", top: 44, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" }}>
          <TouchableOpacity onPress={onClose} style={{ backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 }}>
            <Text style={{ color: "#fff" }}>Close</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setTorch((t) => !t)} style={{ backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 }}>
            <Text style={{ color: "#fff" }}>{torch ? "Torch On" : "Torch Off"}</Text>
          </TouchableOpacity>
        </View>

        {/* shutter */}
        <View style={{ position: "absolute", bottom: 44, width: "100%", alignItems: "center" }}>
          <TouchableOpacity onPress={snap} style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: "#fff" }} />
          </TouchableOpacity>
        </View>

        {busy && (
          <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator size="large" />
            <Text style={{ color: "#fff", marginTop: 8 }}>Processingâ€¦</Text>
          </View>
        )}
      </CameraView>
    </View>
  );
}
