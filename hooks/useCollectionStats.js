// hooks/useCollectionStats.js
import { useCallback, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getLatestPrice,
  getPriceOnOrBefore,
  onSnapshotsChanged,
} from "../services/snapshots";

const K = {
  CATALOG: "@CardIQ/cards_catalog",
  COLLECTION: "@CardIQ/collection_items",
};

function indexById(list) {
  const map = new Map();
  for (const it of list || []) map.set(it.id, it);
  return map;
}
function daysAgoTS(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.getTime();
}
function safeNum(n, fallback = 0) {
  const x = Number(n);
  return Number.isFinite(x) ? x : fallback;
}
function joinName(item, cardsById) {
  const c = cardsById.get(item.card_id);
  return c?.name ?? "Unknown";
}
function joinMeta(item, cardsById) {
  const c = cardsById.get(item.card_id);
  return {
    name: c?.name ?? "Unknown",
    set_name: c?.set_name ?? "",
    finish: c?.finish ?? c?.chosen_finish ?? "",
  };
}
function computeValue(card_id, quantity) {
  const price = safeNum(getLatestPrice(card_id), 0);
  return { price, value: price * safeNum(quantity, 0) };
}

export function useCollectionStats() {
  const [catalog, setCatalog] = useState([]);
  const [collection, setCollection] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setErr] = useState(null);
  const [snapBump, setSnapBump] = useState(0);

  const cardsById = useMemo(() => indexById(catalog), [catalog]);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [rawCat, rawCol] = await Promise.all([
        AsyncStorage.getItem(K.CATALOG),
        AsyncStorage.getItem(K.COLLECTION),
      ]);
      const parsedCat = rawCat ? JSON.parse(rawCat) : [];
      const parsedCol = rawCol ? JSON.parse(rawCol) : [];
      setCatalog(parsedCat);
      setCollection(parsedCol);
    } catch (e) {
      console.error("useCollectionStats: load error", e);
      setErr(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const unsub = onSnapshotsChanged(() => setSnapBump((n) => n + 1));
    return () => unsub && unsub();
  }, [load]);

  const totalValue = useMemo(() => {
    let sum = 0;
    for (const it of collection) {
      const price = safeNum(getLatestPrice(it.card_id), 0);
      sum += price * safeNum(it.quantity, 0);
    }
    return Number(sum.toFixed(2));
  }, [collection, snapBump]);

  const recentAdds = useMemo(() => {
    const sorted = [...collection].sort(
      (a, b) => new Date(b.added_at).getTime() - new Date(a.added_at).getTime()
    );
    return sorted.slice(0, 10).map((it) => ({
      card_id: it.card_id,
      quantity: it.quantity,
      added_at: it.added_at,
      ...joinMeta(it, cardsById),
    }));
  }, [collection, cardsById]);

  const mostValuable = useMemo(() => {
    const rows = collection.map((it) => {
      const { price, value } = computeValue(it.card_id, it.quantity);
      return {
        card_id: it.card_id,
        name: joinName(it, cardsById),
        quantity: it.quantity,
        price,
        value,
      };
    });
    rows.sort((a, b) => b.value - a.value);
    return rows.slice(0, 10);
  }, [collection, cardsById, snapBump]);

  const multiples = useMemo(() => {
    const rows = collection
      .filter((it) => safeNum(it.quantity, 0) >= 2)
      .map((it) => {
        const { price, value } = computeValue(it.card_id, it.quantity);
        return {
          card_id: it.card_id,
          name: joinName(it, cardsById),
          quantity: it.quantity,
          price,
          value,
        };
      });
    rows.sort((a, b) => b.value - a.value);
    return rows.slice(0, 20);
  }, [collection, cardsById, snapBump]);

  function buildTopMovers(days, { minBase = 1, minPctAbs = 2, limit = 10 } = {}) {
    const thenTS = daysAgoTS(days);
    const rows = [];
    for (const it of collection) {
      const current = safeNum(getLatestPrice(it.card_id), NaN);
      const then = safeNum(getPriceOnOrBefore(it.card_id, thenTS), NaN);
      if (!Number.isFinite(current) || !Number.isFinite(then)) continue;
      if (then < minBase) continue;
      const pct = ((current - then) / then) * 100;
      if (Math.abs(pct) < minPctAbs) continue;

      rows.push({
        card_id: it.card_id,
        name: joinName(it, cardsById),
        quantity: it.quantity,
        current: Number(current.toFixed(2)),
        then: Number(then.toFixed(2)),
        pct: Number(pct.toFixed(2)),
      });
    }
    rows.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
    return rows.slice(0, limit);
  }

  const topMovers7 = useMemo(() => buildTopMovers(7), [collection, cardsById, snapBump]);
  const topMovers30 = useMemo(() => buildTopMovers(30), [collection, cardsById, snapBump]);

  return {
    loading,
    error,
    totalValue,
    topMovers7,
    topMovers30,
    recentAdds,
    mostValuable,
    multiples,
    refresh: load,
  };
}
