import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import * as BackgroundFetch from "expo-background-fetch";

import "react-native-get-random-values";
import { v4 as uuidv4 } from "uuid";

import { storage, STORAGE } from "./storage";
import { scryfallGetCardById } from "./scryfall";

const TASK_NAME = "cardiq-price-alerts";
const COOLDOWN_HOURS = 12; // cooldown between notifications per item

// Map finish to Scryfall price key
const finishToPriceKey = (finish) => {
  switch (finish) {
    case "foil": return "usd_foil";
    case "etched": return "usd_etched";
    case "nonfoil":
    default: return "usd";
  }
};

const toNum = (v) => {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
};

export async function ensureNotificationPermissions() {
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    const req = await Notifications.requestPermissionsAsync();
    return req.status === "granted";
  }
  return true;
}

// Core background checker
export async function checkAndNotify() {
  const ok = await ensureNotificationPermissions();
  if (!ok) return BackgroundFetch.Result.NoData;

  const watchlist = (await storage.get(STORAGE.watchlist, [])) || [];
  if (!Array.isArray(watchlist) || watchlist.length === 0) {
    return BackgroundFetch.Result.NoData;
  }

  const now = Date.now();
  const updated = [];
  let triggered = 0;

  for (const item of watchlist) {
    try {
      if (item.active === false) {
        updated.push(item);
        continue;
      }

      const card = await scryfallGetCardById(item.scryfall_id);
      const key = finishToPriceKey(item.finish || "nonfoil");
      const price = toNum(card?.prices?.[key]);
      if (price == null) { updated.push(item); continue; }

      const cmp = item.comparator || "<="; // "<=" or ">="
      const target = toNum(item.target);
      if (target == null) { updated.push(item); continue; }

      let hit = false;
      if (cmp === "<=") hit = price <= target;
      else if (cmp === ">=") hit = price >= target;

      const last = item.lastNotifiedAt ? new Date(item.lastNotifiedAt).getTime() : 0;
      const cooled = now - last > COOLDOWN_HOURS * 3600 * 1000;

      if (hit && cooled) {
        triggered++;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${item.name} ${item.finish ? `(${item.finish})` : ""}`.trim(),
            body: `Price ${cmp} $${target.toFixed(2)} â†’ now $${price.toFixed(2)}`,
            data: { scryfall_id: item.scryfall_id, price, target, cmp, finish: item.finish },
          },
          trigger: null, // send now
        });
        updated.push({ ...item, lastNotifiedAt: new Date().toISOString(), lastPrice: price });
      } else {
        updated.push({ ...item, lastPrice: price });
      }
    } catch (e) {
      updated.push(item);
    }
  }

  await storage.set(STORAGE.watchlist, updated);
  return triggered > 0 ? BackgroundFetch.Result.NewData : BackgroundFetch.Result.NoData;
}

// Background task definition (call once)
let TASK_DEFINED = false;
export function defineBackgroundTask() {
  if (TASK_DEFINED) return;
  TaskManager.defineTask(TASK_NAME, async () => {
    try {
      return await checkAndNotify();
    } catch {
      return BackgroundFetch.Result.Failed;
    }
  });
  TASK_DEFINED = true;
}

export async function enableBackgroundAlerts(enable, options = {}) {
  defineBackgroundTask();
  const isReg = await TaskManager.isTaskRegisteredAsync(TASK_NAME);

  if (enable) {
    if (!isReg) {
      await BackgroundFetch.registerTaskAsync(TASK_NAME, {
        minimumInterval: options.minimumInterval ?? 15 * 60, // 15 mins
        stopOnTerminate: false,
        startOnBoot: true,
      });
    }
  } else {
    if (isReg) {
      await BackgroundFetch.unregisterTaskAsync(TASK_NAME);
    }
  }
}

// ===== Watchlist helpers =====
export async function listWatchItems() {
  const list = await storage.get(STORAGE.watchlist, []);
  return Array.isArray(list) ? list : [];
}

export async function addWatchItem({ scryfall_id, name, finish = "nonfoil", comparator = "<=", target }) {
  const list = await listWatchItems();
  const item = {
    id: uuidv4(),
    scryfall_id,
    name,
    finish,                 // "nonfoil" | "foil" | "etched"
    comparator,             // "<=" | ">="
    target: Number(target), // e.g., 2.50
    active: true,
    createdAt: new Date().toISOString(),
  };
  await storage.set(STORAGE.watchlist, [item, ...list]);
  return item;
}

export async function updateWatchItem(id, patch) {
  const list = await listWatchItems();
  const next = list.map((x) => (x.id === id ? { ...x, ...patch } : x));
  await storage.set(STORAGE.watchlist, next);
  return next.find((x) => x.id === id);
}

export async function setWatchItemActive(id, active) {
  return await updateWatchItem(id, { active: !!active });
}

export async function removeWatchItem(id) {
  const list = await listWatchItems();
  const next = list.filter((x) => x.id !== id);
  await storage.set(STORAGE.watchlist, next);
  return next;
}

// Manual triggers
export async function runPriceCheckNow() {
  return await checkAndNotify();
}
export async function sendTestNotification() {
  const ok = await ensureNotificationPermissions();
  if (!ok) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: "CardIQ test alert", body: "Background alerts are working." },
    trigger: null,
  });
}
