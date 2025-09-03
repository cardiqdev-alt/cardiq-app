import AsyncStorage from "@react-native-async-storage/async-storage";

export const STORAGE = {
  onboarded: "cardiq:onboarded",
  preferredFinish: "cardiq:preferredFinish",
  alertsEnabled: "cardiq:alertsEnabled",
  collection: "cardiq:collection",
  watchlist: "cardiq:watchlist",
};

export const storage = {
  async get(key, fallback) {
    try {
      const v = await AsyncStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  async set(key, val) {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(val));
    } catch {}
  },
};
