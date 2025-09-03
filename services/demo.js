// services/demo.js
// Drop-in demo helpers to seed/clear a beautiful sample collection + snapshots.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { seedSnapshotsForDev, clearAllSnapshots } from "./snapshots";

const KEYS = {
  DEMO: "@CardIQ/demo_mode",
  CATALOG: "@CardIQ/cards_catalog",
  COLLECTION: "@CardIQ/collection_items",
};

const DEMO_CARDS = [
  { id: "c_ragavan",   name: "Ragavan, Nimble Pilferer", set_name: "MH2", finish: "Foil" },
  { id: "c_solitude",  name: "Solitude",                  set_name: "MH2", finish: "Non-Foil" },
  { id: "c_sheoldred", name: "Sheoldred, the Apocalypse", set_name: "DMU", finish: "Non-Foil" },
];

const DEMO_COLLECTION = (nowISO) => [
  { id: "ci1", card_id: "c_ragavan",   quantity: 2, added_at: nowISO, entry_price: 45 },
  { id: "ci2", card_id: "c_solitude",  quantity: 3, added_at: nowISO, entry_price: 18 },
  { id: "ci3", card_id: "c_sheoldred", quantity: 1, added_at: nowISO, entry_price: 60 },
];

export async function enableDemo() {
  const now = new Date().toISOString();
  await AsyncStorage.setItem(KEYS.CATALOG, JSON.stringify(DEMO_CARDS));
  await AsyncStorage.setItem(KEYS.COLLECTION, JSON.stringify(DEMO_COLLECTION(now)));

  // Seed 45d of price history so Top Movers/Value look great immediately
  await seedSnapshotsForDev({
    cardIds: DEMO_CARDS.map((c) => c.id),
    days: 45,
    startPrice: 22,
    volatility: 0.05,
  });

  await AsyncStorage.setItem(KEYS.DEMO, "1");
}

export async function resetDemo() {
  await AsyncStorage.removeItem(KEYS.CATALOG);
  await AsyncStorage.removeItem(KEYS.COLLECTION);
  await AsyncStorage.setItem(KEYS.DEMO, "0");
  await clearAllSnapshots();
}

export async function isDemoEnabled() {
  const v = await AsyncStorage.getItem(KEYS.DEMO);
  return v === "1";
}
