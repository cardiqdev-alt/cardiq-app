// services/collectionHistory.js
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'cardiq:collectionHistory';
const MAX_POINTS = 45;

async function _getMap() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
async function _setMap(map) { try { await AsyncStorage.setItem(KEY, JSON.stringify(map)); } catch {} }

export async function recordCollectionPrice({ scryfall_id, finish='nonfoil', price, at=new Date().toISOString() }) {
  if (!scryfall_id || typeof price !== 'number' || !Number.isFinite(price)) return;
  const k = `${scryfall_id}|${finish}`;
  const map = await _getMap();
  const arr = Array.isArray(map[k]) ? map[k] : [];
  const last = arr[0];
  const sameDay = last && last.at && new Date(last.at).toDateString() === new Date(at).toDateString();
  if (sameDay) arr[0] = { at, price };
  else arr.unshift({ at, price });
  map[k] = arr.slice(0, MAX_POINTS);
  await _setMap(map);
}

export async function getHistoryMap() { return await _getMap(); }
export async function getHistoryFor(scryfall_id, finish='nonfoil') {
  const map = await _getMap();
  const k = `${scryfall_id}|${finish}`;
  return Array.isArray(map[k]) ? map[k] : [];
}

export async function snapshotCollectionPrices(collection=[], { limit=150 }={}) {
  if (!Array.isArray(collection) || collection.length === 0) return 0;
  const now = new Date().toISOString();
  let saved = 0;
  for (const c of collection) {
    if (saved >= limit) break;
    const finish = c.chosen_finish || 'nonfoil';
    const key = finish === 'foil' ? 'usd_foil' : (finish === 'etched' ? 'usd_etched' : 'usd');
    const p = c?.prices?.[key] ?? c?.prices?.usd ?? c?.prices?.usd_foil ?? c?.prices?.usd_etched;
    const num = typeof p === 'string' ? parseFloat(p) : p;
    if (Number.isFinite(num) && num > 0) {
      await recordCollectionPrice({ scryfall_id: c.scryfall_id, finish, price: num, at: now });
      saved += 1;
    }
  }
  return saved;
}

export function pickBaseline(history=[], days=7) {
  if (!Array.isArray(history) || history.length === 0) return null;
  const target = Date.now() - days*24*3600*1000;
  let baseline = history[history.length - 1];
  for (const h of history) {
    const t = new Date(h.at).getTime();
    if (isFinite(t) && t <= target) { baseline = h; break; }
  }
  return baseline || null;
}
