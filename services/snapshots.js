// services/snapshots.js
import AsyncStorage from "@react-native-async-storage/async-storage";

const SNAP_KEY = "@CardIQ/price_snapshots_v1";
const LAST_SNAPSHOT_TS = "@CardIQ/snapshots_last_run";

let loaded = false;
let index = new Map(); // card_id -> [{ ts:number, price:number }]
const listeners = new Set();

function emit() { for (const cb of listeners) { try { cb(); } catch {} } }
export function onSnapshotsChanged(cb) { listeners.add(cb); return () => listeners.delete(cb); }

function dayKeyUTC(ts) { return new Date(ts).toISOString().slice(0, 10); }

async function ensureLoaded() {
  if (loaded) return;
  const raw = await AsyncStorage.getItem(SNAP_KEY);
  if (raw) {
    const obj = JSON.parse(raw);
    for (const [card_id, arr] of Object.entries(obj)) {
      index.set(card_id, (arr || []).map((r) => ({ ts: +r.ts, price: +r.price })));
    }
  }
  loaded = true;
}
async function persist() {
  const obj = {};
  for (const [card_id, arr] of index.entries()) obj[card_id] = arr;
  await AsyncStorage.setItem(SNAP_KEY, JSON.stringify(obj));
  emit();
}
function upsertRow(card_id, ts, price) {
  const arr = index.get(card_id) || [];
  const key = dayKeyUTC(ts);
  const i = arr.findIndex((r) => dayKeyUTC(r.ts) === key);
  if (i >= 0) arr[i] = { ts, price };
  else { arr.push({ ts, price }); arr.sort((a, b) => a.ts - b.ts); }
  index.set(card_id, arr);
}

export async function getSnapshotsForCard(card_id) { await ensureLoaded(); return index.get(card_id) || []; }
export function getLatestPrice(card_id) { const arr = index.get(card_id); return arr && arr.length ? arr[arr.length - 1].price : undefined; }
export function getPriceOnOrBefore(card_id, ts) {
  const arr = index.get(card_id); if (!arr || !arr.length) return undefined;
  let lo = 0, hi = arr.length - 1, ans = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid].ts <= ts) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
  return ans >= 0 ? arr[ans].price : undefined;
}

export async function snapshotNow({
  cards = [],
  priceFetcher,
  onlyCardsInCollection = true,
  getCollectionFn,
} = {}) {
  await ensureLoaded();
  if (!priceFetcher || typeof priceFetcher !== "function") {
    throw new Error("snapshotNow requires a priceFetcher(card) => Promise<number>");
  }

  let targetCards = cards;
  if (onlyCardsInCollection && !cards?.length) {
    if (!getCollectionFn) {
      const raw = await AsyncStorage.getItem("@CardIQ/collection_items");
      const parsed = raw ? JSON.parse(raw) : [];
      const ids = Array.from(new Set(parsed.map((x) => x.card_id)));
      targetCards = ids.map((id) => ({ id }));
    } else {
      const col = await getCollectionFn();
      const ids = Array.from(new Set(col.map((x) => x.card_id)));
      targetCards = ids.map((id) => ({ id }));
    }
  }

  const now = Date.now();
  const results = await Promise.allSettled(
    (targetCards || []).map(async (card) => {
      const price = await priceFetcher(card);
      return { card_id: card.id, price: Number(price) };
    })
  );

  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    const { card_id, price } = r.value || {};
    if (!card_id || !Number.isFinite(price)) continue;
    upsertRow(card_id, now, price);
  }

  await AsyncStorage.setItem(LAST_SNAPSHOT_TS, String(now));
  await persist();
}

export async function getLastSnapshotTS() {
  const v = await AsyncStorage.getItem(LAST_SNAPSHOT_TS);
  return v ? Number(v) : undefined;
}

// Dev helpers
export async function seedSnapshotsForDev({
  cardIds = [],
  days = 30,
  startPrice = 10,
  volatility = 0.04,
} = {}) {
  await ensureLoaded();
  const start = new Date(); start.setUTCDate(start.getUTCDate() - days);
  let baseTS = start.getTime();

  for (const card_id of cardIds) {
    let p = startPrice + (Math.random() * 4 - 2);
    const series = [];
    for (let i = 0; i <= days; i++) {
      const noise = (Math.random() * 2 - 1) * volatility * p;
      p = Math.max(0.1, p + noise);
      const ts = baseTS + i * 24 * 3600 * 1000;
      series.push({ ts, price: Number(p.toFixed(2)) });
    }
    index.set(card_id, series);
  }
  await persist();
}
export async function clearAllSnapshots() {
  index = new Map();
  await AsyncStorage.removeItem(SNAP_KEY);
  emit();
}

export async function initSnapshots() {
  await ensureLoaded();
}
