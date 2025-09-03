
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "cardiq:priceHistory";
const MAX_POINTS = 60; // keep last 60 samples per key (~1-2 months if sampled daily)

async function loadAll() {
  try {
    const txt = await AsyncStorage.getItem(KEY);
    return txt ? JSON.parse(txt) : {};
  } catch {
    return {};
  }
}

async function saveAll(obj) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(obj));
  } catch {}
}

export function makeKey(scryfall_id, finish = "nonfoil") {
  return `${scryfall_id}:${finish}`;
}

export async function recordWatchPrice({ scryfall_id, finish = "nonfoil", price, ts = Date.now() }) {
  if (price == null) return;
  const key = makeKey(scryfall_id, finish);
  const all = await loadAll();
  const arr = Array.isArray(all[key]) ? all[key] : [];
  // Drop duplicates within 6 hours to avoid spam
  const SIX_H = 6 * 3600 * 1000;
  if (arr.length && ts - arr[0].ts < SIX_H) {
    // update latest point in place
    arr[0] = { ts, price };
  } else {
    arr.unshift({ ts, price });
  }
  all[key] = arr.slice(0, MAX_POINTS);
  await saveAll(all);
}

export async function getWatchHistory(scryfall_id, finish = "nonfoil") {
  const key = makeKey(scryfall_id, finish);
  const all = await loadAll();
  return Array.isArray(all[key]) ? all[key] : [];
}

export async function clearAllHistory() {
  await AsyncStorage.removeItem(KEY);
}
