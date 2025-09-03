// CardIQ — Full App.js (Background Refresh + Notifications + Batch Add + Filters/Tags/Saved Views + AI Coach)

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  ActivityIndicator,
  TextInput,
  FlatList,
  TouchableOpacity,
  ScrollView,
  Modal,
  SafeAreaView,
  Platform,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import * as Notifications from 'expo-notifications';

/* ===== Theme (Gray + Orange) ===== */
const colors = {
  bg: '#111315',
  card: '#1a1d1f',
  soft: '#24292d',
  text: '#f3f4f6',
  subtext: '#cbd5e1',
  border: '#2a2f34',
  accent: '#f97316',
  accentBg: 'rgba(249,115,22,0.15)',
  accentBorder: '#fb923c',
  muted: '#9ca3af',
};

const ALLOWED_TABS = new Set(['dashboard', 'scan', 'collection', 'notifications', 'coach', 'market']);
const FINISH_OPTIONS = ['auto', 'nonfoil', 'foil', 'etched'];

// Replace with your backend for image classification if/when used
const CLASSIFIER_URL = 'http://127.0.0.1:8000/classify';

/* ===== Background Task constants ===== */
const BG_TASK = 'CARDIQ_BG_REFRESH';
const BG_MINUTES_FLOOR = 15; // iOS/Android are most reliable ≥ 15m

/* ===== UI Atoms ===== */
const DashboardCard = ({ title, subtitle, children }) => (
  <View style={styles.dashboardCard}>
    <View style={styles.dashboardCardHeader}>
      <Text style={styles.dashboardCardTitle}>{title}</Text>
      {subtitle ? <Text style={styles.dashboardCardSubtitle}>{subtitle}</Text> : null}
    </View>
    {children ? <View style={styles.dashboardCardBody}>{children}</View> : null}
  </View>
);

const NotificationItem = ({ title, message, time }) => (
  <View style={styles.notificationItem}>
    <Text style={styles.notificationTitle}>{title}</Text>
    <Text style={styles.notificationMessage}>{message}</Text>
    {time ? <Text style={styles.notificationTime}>{time}</Text> : null}
  </View>
);

/* No-deps sparkline made of bars */
const Sparkline = ({ values = [], width = 90, height = 28 }) => {
  if (!Array.isArray(values) || values.length === 0) return <View style={{ width, height }} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const barWidth = 3;
  const gap = 2;
  return (
    <View style={{ width, height, flexDirection: 'row', alignItems: 'flex-end' }}>
      {values.map((v, i) => {
        const h = Math.max(2, Math.round(((v - min) / span) * height));
        return (
          <View
            key={i}
            style={{
              width: barWidth,
              height: h,
              backgroundColor: colors.accent,
              marginRight: i === values.length - 1 ? 0 : gap,
              alignSelf: 'flex-end',
              borderTopLeftRadius: 2,
              borderTopRightRadius: 2,
            }}
          />
        );
      })}
    </View>
  );
};

/* ===== Helpers ===== */
const toNumber = (v) => (v == null ? null : Number(v));
const fmtUSD = (n) => (n == null || isNaN(n) ? '—' : `$${n.toFixed(2)}`);
const friendlyFinish = (f) => (!f ? null : f === 'nonfoil' ? 'Nonfoil' : f[0].toUpperCase() + f.slice(1));

/** Choose price based on user's finish preference with sensible fallback */
const priceFromCard = (card, finishPref = 'auto') => {
  const map = {
    nonfoil: toNumber(card?.prices?.usd),
    foil: toNumber(card?.prices?.usd_foil),
    etched: toNumber(card?.prices?.usd_etched),
  };
  if (finishPref === 'nonfoil' || finishPref === 'foil' || finishPref === 'etched') {
    return map[finishPref] ?? map.nonfoil ?? map.foil ?? map.etched ?? null;
  }
  // auto: prefer nonfoil -> foil -> etched
  return map.nonfoil ?? map.foil ?? map.etched ?? null;
};

/** Return a displayable image URL for Scryfall cards, including DFC */
const getCardImage = (card) => {
  if (card?.image_uris?.normal || card?.image_uris?.large) {
    return card.image_uris.normal ?? card.image_uris.large;
  }
  if (Array.isArray(card?.card_faces) && card.card_faces.length > 0) {
    const f = card.card_faces[0];
    if (f?.image_uris?.normal || f?.image_uris?.large || f?.image_uris?.art_crop) {
      return f.image_uris.normal ?? f.image_uris.large ?? f.image_uris.art_crop;
    }
  }
  return null;
};

/** Fetch all printings for an oracle_id (paged) */
async function scryfallPrintsByOracle(oracleId, limit = 80) {
  let url = `https://api.scryfall.com/cards/search?order=released&q=oracleid%3A${encodeURIComponent(
    oracleId
  )}&unique=prints`;
  const out = [];
  try {
    while (url && out.length < limit) {
      const res = await fetch(url);
      const json = await res.json();
      if (Array.isArray(json?.data)) out.push(...json.data);
      if (json?.has_more && json?.next_page && out.length < limit) url = json.next_page;
      else break;
    }
  } catch (e) {
    console.error('prints fetch failed', e);
  }
  // newest first
  out.sort((a, b) => (b.released_at || '').localeCompare(a.released_at || ''));
  return out.slice(0, limit);
}

/** POST /cards/collection in chunks to refresh pricing and images */
async function scryfallBatchFetchByIds(ids) {
  const CHUNK = 70; // keep under Scryfall's ~75 identifiers/request
  const out = new Map();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const slice = ids.slice(i, i + CHUNK);
    const body = { identifiers: slice.map((id) => ({ id })) };
    try {
      const res = await fetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      for (const c of data) out.set(c.id, c);
      if (i + CHUNK < ids.length) await new Promise((r) => setTimeout(r, 150));
    } catch (e) {
      console.error('Scryfall collection fetch failed', e);
    }
  }
  return out;
}

/** Fetch exact printing by set code + collector number */
async function scryfallBySetNum(set, num) {
  try {
    const res = await fetch(`https://api.scryfall.com/cards/${set}/${encodeURIComponent(num)}`);
    const json = await res.json();
    if (json?.object === 'error') return null;
    return json;
  } catch {
    return null;
  }
}

async function scryfallSearch(params) {
  // params: { q, order, dir, unique, page }
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v != null) sp.set(k, String(v));
  });
  const url = `https://api.scryfall.com/cards/search?${sp.toString()}`;
  const res = await fetch(encodeURI(url));
  const json = await res.json();
  if (json?.object === 'error') throw new Error(json.details || 'Scryfall search error');
  return json; // { data, has_more, next_page }
}

async function scryfallSets() {
  const res = await fetch('https://api.scryfall.com/sets');
  const json = await res.json();
  if (json?.object === 'error') throw new Error(json.details || 'Scryfall sets error');
  return json?.data || [];
}

// --- Market data providers (client-safe) ---

async function fetchTopExpensiveToday(limit = 5) {
  // Most expensive paper printings right now
  // Exclude basics to keep it interesting
  const json = await scryfallSearch({
    q: 'game:paper usd>0 -t:basic',
    order: 'usd',
    dir: 'desc',
    unique: 'prints',
  });
  return (json.data || []).slice(0, limit).map((c) => ({
    id: c.id,
    name: c.name,
    set_name: c.set_name,
    set: c.set,
    collector_number: c.collector_number,
    image: getCardImage(c),
    price: priceFromCard(c, 'nonfoil') ?? priceFromCard(c, 'foil') ?? priceFromCard(c, 'etched'),
  }));
}

async function fetchUpcomingSets(limit = 6) {
  const all = await scryfallSets();
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = all
    .filter((s) => s?.released_at && s.released_at >= today)
    .sort((a, b) => (a.released_at || '').localeCompare(b.released_at || ''))
    .slice(0, limit)
    .map((s) => ({
      code: s.code,
      name: s.name,
      released_at: s.released_at,
      set_type: s.set_type,
      icon_svg_uri: s.icon_svg_uri,
    }));
  return upcoming;
}

async function fetchEdhrecTrending(limit = 5) {
  // Popular in Commander right now (proxy for casual demand)
  const json = await scryfallSearch({
    q: 'game:paper -t:basic',
    order: 'edhrec',
    dir: 'desc',
    unique: 'cards',
  });
  return (json.data || []).slice(0, limit).map((c) => ({
    id: c.id,
    name: c.name,
    set_name: c.set_name,
    set: c.set,
    collector_number: c.collector_number,
    image: getCardImage(c),
    // EDHREC order is popularity; we still show a price for context
    price: priceFromCard(c, 'nonfoil') ?? priceFromCard(c, 'foil') ?? priceFromCard(c, 'etched'),
  }));
}

// Optional: plug your own provider for movers/shakers (daily/weekly)
// For now return [] so the UI shows a friendly "connect a provider" state.
async function fetchMoversShakers(kind = 'daily') {
  // kind: 'daily' | 'weekly'
  return { winners: [], losers: [] };
}


/* ===== Persistence helpers ===== */
const storage = {
  async get(key, fallback) {
    try {
      const v = await AsyncStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) {
      console.error('Storage get error', key, e);
      return fallback;
    }
  },
  async set(key, value) {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('Storage set error', key, e);
    }
  },
};

/* ===== Background task implementation (runs even when app is closed) ===== */
async function bgRefreshAndAlert() {
  // Load persisted state
  const settings = (await storage.get('cardiq:settings', {})) || {};
  const enableBgAlerts = !!settings.enableBgAlerts;
  const preferredFinish = settings.preferredFinish ?? 'auto';
  const collection = (await storage.get('cardiq:collection', [])) || [];
  const watchlist = (await storage.get('cardiq:watchlist', [])) || [];
  const history = (await storage.get('cardiq:history', {})) || {};
  const lastKeys = (await storage.get('cardiq:bg:lastAlertKeys', [])) || [];

  if (!enableBgAlerts) return BackgroundFetch.BackgroundFetchResult.NoData;

  const idSet = new Set();
  collection.forEach((c) => idSet.add(c.id));
  watchlist.forEach((w) => idSet.add(w.id));
  const ids = Array.from(idSet);
  if (ids.length === 0) return BackgroundFetch.BackgroundFetchResult.NoData;

  const results = await scryfallBatchFetchByIds(ids);
  const priceUpdates = [];

  // Update collection prices + minimal fields
  const nextCollection = collection.map((item) => {
    const c = results.get(item.id);
    if (!c) return item;
    const p = priceFromCard(c, item.finish ?? preferredFinish);
    if (p != null) priceUpdates.push({ id: item.id, price: p });
    return {
      ...item,
      price: p,
      image: item.image ?? getCardImage(c),
      set_name: c.set_name ?? item.set_name,
      rarity: c.rarity ?? item.rarity,
      oracle_id: c.oracle_id ?? item.oracle_id,
      set: c.set ?? item.set,
      collector_number: c.collector_number ?? item.collector_number,
    };
  });

  // Update watchlist prices
  const nextWatch = watchlist.map((w) => {
    const c = results.get(w.id);
    if (!c) return w;
    const p = priceFromCard(c, w.finish ?? preferredFinish);
    if (p != null) priceUpdates.push({ id: w.id, price: p });
    return { ...w, price: p, image: w.image ?? getCardImage(c) };
  });

  // Update price history (keep 20 points)
  if (priceUpdates.length > 0) {
    const now = Date.now();
    for (const { id, price } of priceUpdates) {
      const arr = Array.isArray(history[id]) ? history[id].slice() : [];
      const last = arr[arr.length - 1];
      if (!last || last.p !== price) {
        arr.push({ t: now, p: price });
        if (arr.length > 20) arr.shift();
        history[id] = arr;
      }
    }
  }

  // Alerts
  const notifications = (await storage.get('cardiq:notifications', [])) || [];
  const newNotes = [];
  const nowStr = new Date().toLocaleString();

  for (const w of nextWatch) {
    const price = w.price != null ? Number(w.price) : null;
    if (price == null) continue;

    if (w.targetBuy != null && price <= w.targetBuy) {
      const key = `buy:${w.id}:${w.targetBuy}:${price}`;
      if (!lastKeys.includes(key)) {
        const title = 'Price Drop Opportunity';
        const body = `${w.name} is ${fmtUSD(price)} (≤ target ${fmtUSD(w.targetBuy)}).`;
        newNotes.push({ id: `${w.id}-buy-${Date.now()}`, title, message: body, time: nowStr });
        try {
          await Notifications.scheduleNotificationAsync({
            content: { title, body, data: { id: w.id } },
            trigger: null, // fire immediately
          });
        } catch {}
        lastKeys.push(key);
        if (lastKeys.length > 50) lastKeys.shift();
      }
    }
    if (w.targetSell != null && price >= w.targetSell) {
      const key = `sell:${w.id}:${w.targetSell}:${price}`;
      if (!lastKeys.includes(key)) {
        const title = 'Price Spike Alert';
        const body = `${w.name} is ${fmtUSD(price)} (≥ target ${fmtUSD(w.targetSell)}).`;
        newNotes.push({ id: `${w.id}-sell-${Date.now()}`, title, message: body, time: nowStr });
        try {
          await Notifications.scheduleNotificationAsync({
            content: { title, body, data: { id: w.id } },
            trigger: null,
          });
        } catch {}
        lastKeys.push(key);
        if (lastKeys.length > 50) lastKeys.shift();
      }
    }
  }

  // Persist updates
  await storage.set('cardiq:collection', nextCollection);
  await storage.set('cardiq:watchlist', nextWatch);
  await storage.set('cardiq:history', history);
  if (newNotes.length > 0) {
    await storage.set('cardiq:notifications', [...newNotes, ...notifications]);
  }
  await storage.set('cardiq:lastRefreshAt', new Date().toLocaleTimeString());
  await storage.set('cardiq:bg:lastAlertKeys', lastKeys);

  return BackgroundFetch.BackgroundFetchResult.NewData;
}

/* Define the background task at module scope */
TaskManager.defineTask(BG_TASK, async () => {
  try {
    return await bgRefreshAndAlert();
  } catch (e) {
    console.error('BG task error', e);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export default function App() {
  const [hydrated, setHydrated] = useState(false); // avoid writing before load

  const [image, setImage] = useState(null);
  const [recognizing, setRecognizing] = useState(false);
  const [manualEntry, setManualEntry] = useState('');
  const [suggestions, setSuggestions] = useState([]);

  // Collection & tabs
  const [collection, setCollection] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Watchlist & alerts
  const [watchlist, setWatchlist] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Watchlist config modal
  const [watchConfigOpen, setWatchConfigOpen] = useState(false);
  const [watchConfigCard, setWatchConfigCard] = useState(null);
  const [targetBuy, setTargetBuy] = useState('');
  const [targetSell, setTargetSell] = useState('');

  // Printing picker modal
  const [printPickerOpen, setPrintPickerOpen] = useState(false);
  const [printPickerLoading, setPrintPickerLoading] = useState(false);
  const [printPickerList, setPrintPickerList] = useState([]);
  const [printPickerCard, setPrintPickerCard] = useState(null); // collection or batch item object
  const [printFinishChoice, setPrintFinishChoice] = useState('auto');
  const [printPickerContext, setPrintPickerContext] = useState(null); // {type:'collection'|'batch', key}

  // Most recently fetched card (to quickly add to watchlist)
  const [lastCardFetched, setLastCardFetched] = useState(null);

  // Live price refresh
  const [refreshingPrices, setRefreshingPrices] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);  // in-app timer
  const [autoAlerts, setAutoAlerts] = useState(true);    // in-app alert scan
  const [refreshMinutes, setRefreshMinutes] = useState('5'); // string for TextInput
  const [lastRefreshAt, setLastRefreshAt] = useState(null);
  const [preferredFinish, setPreferredFinish] = useState('auto');

  // NEW: background alerts toggle
  const [enableBgAlerts, setEnableBgAlerts] = useState(true);

  // In-app price history for “Top Movers”
  const [priceHistory, setPriceHistory] = useState({}); // { [cardId]: [{t, p}] }

  // Avoid duplicate alert spam (basic same-message suppression)
  const lastAlertHashRef = useRef(null);

  // Confirm dialog for "Clear All Data"
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Data Tools (Export/Import)
  const [dataToolsOpen, setDataToolsOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('json');
  const [exportText, setExportText] = useState('');
  const [importText, setImportText] = useState('');

  // Batch Add
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [batchParsing, setBatchParsing] = useState(false);
  const [batchItems, setBatchItems] = useState([]); // review list
  const [batchStep, setBatchStep] = useState('paste'); // 'paste' | 'review'

  // Tags / Filters / Saved Views
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filterFinish, setFilterFinish] = useState('any'); // any | nonfoil | foil | etched
  const [filterWatchedOnly, setFilterWatchedOnly] = useState(false);
  const [filterTag, setFilterTag] = useState(null);
  const [sortKey, setSortKey] = useState('name'); // name | price | qty | pct
  const [savedViews, setSavedViews] = useState([]);

  // AI Coach (chat)
  const [coachMessages, setCoachMessages] = useState([]); // [{id, role, text, time}]
  const [coachInput, setCoachInput] = useState('');
  const [coachBusy, setCoachBusy] = useState(false);
  
  // Market tab state
  const [marketLoading, setMarketLoading] = useState(false);
  const [market, setMarket] = useState({
  dailyWinners: [],
  dailyLosers: [],
  weeklyWinners: [],
  weeklyLosers: [],
  topExpensive: [],
  upcomingSets: [],
  edhrecTrending: [],
  lastUpdated: null,
  error: null,
  });

// === Market loader (fetches all market widgets) ===
const loadMarket = async () => {
  setMarketLoading(true);
  try {
    const [exp, sets, edh, dMov, wMov] = await Promise.all([
      fetchTopExpensiveToday(5),
      fetchUpcomingSets(6),
      fetchEdhrecTrending(5),
      fetchMoversShakers('daily'),
      fetchMoversShakers('weekly'),
    ]);

    setMarket({
      dailyWinners: (dMov?.winners || []).slice(0, 3),
      dailyLosers:  (dMov?.losers  || []).slice(0, 3),
      weeklyWinners:(wMov?.winners || []).slice(0, 3),
      weeklyLosers: (wMov?.losers  || []).slice(0, 3),
      topExpensive: exp,
      upcomingSets: sets,
      edhrecTrending: edh,
      lastUpdated: new Date().toLocaleTimeString(),
      error: null,
    });
  } catch (e) {
    console.error('Market load failed', e);
    setMarket((m) => ({ ...m, error: 'Unable to load some market data.' }));
  } finally {
    setMarketLoading(false);
  }
};


  const CLEAR_KEYS = [
    'cardiq:collection',
    'cardiq:watchlist',
    'cardiq:notifications',
    'cardiq:settings',
    'cardiq:lastRefreshAt',
    'cardiq:activeTab',
    'cardiq:lastCardFetched',
    'cardiq:history',
    'cardiq:coach:messages',
    'cardiq:views',
    'cardiq:filters',
    'cardiq:bg:lastAlertKeys',
  ];

  const clearAllData = async () => {
    try {
      await AsyncStorage.multiRemove(CLEAR_KEYS);
      setCollection([]);
      setWatchlist([]);
      setNotifications([]);
      setPriceHistory({});
      setLastCardFetched(null);
      setActiveTab('dashboard');
      setAutoRefresh(true);
      setAutoAlerts(true);
      setRefreshMinutes('5');
      setLastRefreshAt(null);
      setPreferredFinish('auto');
      setCoachMessages([]);
      setSavedViews([]);
      setSearchText('');
      setFilterFinish('any');
      setFilterWatchedOnly(false);
      setFilterTag(null);
      setSortKey('name');
      setEnableBgAlerts(true);
    } catch (e) {
      console.error('Clear all data failed', e);
    } finally {
      setConfirmClearOpen(false);
      setSettingsOpen(false);
    }
  };

  /* ----- Load persisted state on mount ----- */
  useEffect(() => {
    (async () => {
      const [
        savedCollection,
        savedWatchlist,
        savedNotifications,
        savedSettings,
        savedLastRefreshAt,
        savedActiveTab,
        savedLastCardFetched,
        savedHistory,
        savedCoach,
        savedViews_,
        savedFilters,
      ] = await Promise.all([
        storage.get('cardiq:collection', []),
        storage.get('cardiq:watchlist', []),
        storage.get('cardiq:notifications', []),
        storage.get('cardiq:settings', null),
        storage.get('cardiq:lastRefreshAt', null),
        storage.get('cardiq:activeTab', null),
        storage.get('cardiq:lastCardFetched', null),
        storage.get('cardiq:history', {}),
        storage.get('cardiq:coach:messages', []),
        storage.get('cardiq:views', []),
        storage.get('cardiq:filters', null),
      ]);

      if (Array.isArray(savedCollection)) setCollection(savedCollection);
      if (Array.isArray(savedWatchlist)) setWatchlist(savedWatchlist);
      if (Array.isArray(savedNotifications)) setNotifications(savedNotifications);
      if (savedHistory && typeof savedHistory === 'object') setPriceHistory(savedHistory);
      if (Array.isArray(savedCoach)) setCoachMessages(savedCoach);
      if (Array.isArray(savedViews_)) setSavedViews(savedViews_);

      if (savedFilters) {
        setSearchText(savedFilters.searchText || '');
        setFilterFinish(savedFilters.filterFinish || 'any');
        setFilterWatchedOnly(!!savedFilters.filterWatchedOnly);
        setFilterTag(savedFilters.filterTag || null);
        setSortKey(savedFilters.sortKey || 'name');
      }

      if (savedSettings) {
        setAutoRefresh(!!savedSettings.autoRefresh);
        setAutoAlerts(!!savedSettings.autoAlerts);
        setEnableBgAlerts(savedSettings.enableBgAlerts ?? true);
        setRefreshMinutes(String(savedSettings.refreshMinutes ?? '5'));
        const pref = savedSettings.preferredFinish ?? 'auto';
        setPreferredFinish(FINISH_OPTIONS.includes(pref) ? pref : 'auto');
      }
      if (savedLastRefreshAt) setLastRefreshAt(savedLastRefreshAt);
      if (savedActiveTab && ALLOWED_TABS.has(savedActiveTab)) setActiveTab(savedActiveTab);
      if (savedLastCardFetched) setLastCardFetched(savedLastCardFetched);

      setHydrated(true);
    })();
  }, []);

  /* ----- Persist when these change (after hydration) ----- */
  useEffect(() => { if (hydrated) storage.set('cardiq:collection', collection); }, [collection, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:watchlist', watchlist); }, [watchlist, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:notifications', notifications); }, [notifications, hydrated]);
  useEffect(() => {
    if (hydrated) storage.set('cardiq:settings', { autoRefresh, autoAlerts, refreshMinutes, preferredFinish, enableBgAlerts });
  }, [autoRefresh, autoAlerts, refreshMinutes, preferredFinish, enableBgAlerts, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:lastRefreshAt', lastRefreshAt); }, [lastRefreshAt, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:activeTab', activeTab); }, [activeTab, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:lastCardFetched', lastCardFetched); }, [lastCardFetched, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:history', priceHistory); }, [priceHistory, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:coach:messages', coachMessages); }, [coachMessages, hydrated]);
  useEffect(() => { if (hydrated) storage.set('cardiq:views', savedViews); }, [savedViews, hydrated]);
  useEffect(() => {
    if (hydrated) storage.set('cardiq:filters', { searchText, filterFinish, filterWatchedOnly, filterTag, sortKey });
  }, [searchText, filterFinish, filterWatchedOnly, filterTag, sortKey, hydrated]);

  /* ----- Notifications permission + Android channel ----- */
  useEffect(() => {
    (async () => {
      try {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
        });
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') await Notifications.requestPermissionsAsync();
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Default',
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        }
      } catch (e) {
        console.warn('Notifications setup failed', e);
      }
    })();
  }, []);

  /* ----- Background fetch register/unregister when settings change ----- */
  useEffect(() => {
    if (!hydrated) return;
    (async () => {
      try {
        if (enableBgAlerts) {
          const mins = Math.max(BG_MINUTES_FLOOR, Number(refreshMinutes) || BG_MINUTES_FLOOR);
          try {
            await BackgroundFetch.registerTaskAsync(BG_TASK, {
              minimumInterval: mins * 60,
              stopOnTerminate: false,
              startOnBoot: true,
            });
          } catch (e) {
            try { await BackgroundFetch.unregisterTaskAsync(BG_TASK); } catch {}
            await BackgroundFetch.registerTaskAsync(BG_TASK, {
              minimumInterval: mins * 60,
              stopOnTerminate: false,
              startOnBoot: true,
            });
          }
        } else {
          try { await BackgroundFetch.unregisterTaskAsync(BG_TASK); } catch {}
        }
      } catch (e) {
        console.warn('BackgroundFetch registration issue', e);
      }
    })();
  }, [enableBgAlerts, refreshMinutes, hydrated]);
  
  useEffect(() => {
  if (activeTab === 'market' && !market.lastUpdated && !marketLoading) {
    loadMarket();
  }
}, [activeTab, market.lastUpdated, marketLoading]);


  /* ----- Scanner & search ----- */
  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        alert('Permission to access media library is required!');
        return;
      }
      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
        allowsEditing: false,
      });
      if (!pick.canceled) {
        setImage(pick.assets[0].uri);
        setLastCardFetched(null);
      }
    } catch (err) {
      console.error(err);
      alert('Error selecting image');
    }
  };

  const scanImageWithBackend = async (uri) => {
    const body = new FormData();
    body.append('file', { uri, name: 'card.jpg', type: 'image/jpeg' });
    const res = await fetch(CLASSIFIER_URL, { method: 'POST', body });
    if (!res.ok) throw new Error(`Classifier ${res.status}`);
    return res.json(); // expected: { name: "Card Name" }
  };

  const recognizeImage = async () => {
    if (!image) {
      alert('Please upload an image first.');
      return;
    }
    setRecognizing(true);
    try {
      const cls = await scanImageWithBackend(image);
      const name = cls?.name?.trim();
      if (!name) {
        alert('Could not recognize a card from the image.');
        return;
      }
      await addCardByName(name);
      setActiveTab('scan');
    } catch (e) {
      console.error(e);
      alert(
        'Recognition failed. If testing on a device, replace 127.0.0.1 with your computer’s LAN IP in CLASSIFIER_URL.'
      );
    } finally {
      setRecognizing(false);
    }
  };

  const fetchSuggestions = async (text) => {
    setManualEntry(text);
    if (!text || text.length < 2) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await fetch(`https://api.scryfall.com/cards/autocomplete?q=${encodeURIComponent(text)}`);
      const json = await res.json();
      const names = json?.data || [];
      setSuggestions(names.slice(0, 10).map((name, idx) => ({ id: `${name}-${idx}`, name })));
    } catch (err) {
      console.error(err);
      setSuggestions([]);
    }
  };

  const addCardByName = async (name) => {
    const res = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(name)}`);
    const data = await res.json();
    if (data?.object === 'error') {
      alert(data.details || 'Card not found');
      return;
    }
    if (data?.id) {
      const price = priceFromCard(data, preferredFinish);
      const imageUrl = getCardImage(data);

      const newItem = {
        id: data.id, // printing-specific id
        name: data.name,
        set_name: data.set_name,
        rarity: data.rarity,
        image: imageUrl,
        quantity: 1,
        price,
        oracle_id: data.oracle_id,
        finish: null, // null = use global preferredFinish
        set: data.set, // e.g., "mom"
        collector_number: data.collector_number, // e.g., "123"
        tags: [],
      };

      setCollection((prev) => {
        const existing = prev.find((x) => x.id === newItem.id);
        if (existing) {
          return prev.map((x) => (x.id === newItem.id ? { ...x, quantity: x.quantity + 1 } : x));
        }
        return [newItem, ...prev];
      });

      setLastCardFetched(newItem);
    } else {
      alert('Card not found');
    }
  };

  const handleManualSubmit = async () => {
    if (!manualEntry?.trim()) return;
    try {
      await addCardByName(manualEntry.trim());
      setManualEntry('');
      setSuggestions([]);
    } catch (err) {
      console.error(err);
      alert('Error fetching card');
    }
  };

  const removeFromCollection = (id) => {
    setCollection((prev) => prev.filter((x) => x.id !== id));
  };

  /* ----- Printing & Finish Picker ----- */
  const openPrintingPicker = async (item, source = 'collection') => {
    try {
      setPrintPickerCard(item);
      setPrintFinishChoice(item?.finish ?? 'auto');
      setPrintPickerContext({ type: source, key: source === 'collection' ? item.id : item.key });
      setPrintPickerOpen(true);
      setPrintPickerLoading(true);

      let oracleId = item?.oracle_id;
      if (!oracleId) {
        // fallback: fetch by name to get oracle_id
        const res = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(item.name)}`);
        const data = await res.json();
        oracleId = data?.oracle_id;
      }
      if (!oracleId) {
        alert('Unable to load printings for this card.');
        setPrintPickerOpen(false);
        return;
      }
      const prints = await scryfallPrintsByOracle(oracleId, 80);
      setPrintPickerList(prints);
    } catch (e) {
      console.error(e);
      alert('Failed to load printings.');
      setPrintPickerOpen(false);
    } finally {
      setPrintPickerLoading(false);
    }
  };

  const applyPrintingSelection = (selected) => {
    if (!printPickerCard || !selected?.id) return;
    const chosenFinish = printFinishChoice; // 'auto' | 'nonfoil' | 'foil' | 'etched'
    const chosenFinishValue = chosenFinish === 'auto' ? null : chosenFinish;
    const newPrice = priceFromCard(selected, chosenFinish === 'auto' ? preferredFinish : chosenFinish);
    const newImage = getCardImage(selected);

    if (printPickerContext?.type === 'batch') {
      setBatchItems((prev) =>
        prev.map((it) =>
          it.key === printPickerContext.key
            ? {
                ...it,
                id: selected.id,
                name: selected.name,
                set_name: selected.set_name,
                set: selected.set,
                collector_number: selected.collector_number,
                image: newImage ?? it.image,
                price: newPrice,
                oracle_id: selected.oracle_id,
                finish: chosenFinishValue,
                _raw: selected,
              }
            : it
        )
      );
    } else {
      setCollection((prev) => {
        const oldId = printPickerCard.id;
        const existingIdx = prev.findIndex((x) => x.id === oldId);
        if (existingIdx < 0) return prev;

        // If another entry already has this printing id, merge quantities
        const otherIdx = prev.findIndex((x) => x.id === selected.id);
        const updatedItem = {
          ...prev[existingIdx],
          id: selected.id,
          set_name: selected.set_name,
          rarity: selected.rarity,
          image: newImage ?? prev[existingIdx].image,
          price: newPrice,
          oracle_id: selected.oracle_id,
          finish: chosenFinishValue,
          set: selected.set,
          collector_number: selected.collector_number,
        };

        if (otherIdx >= 0 && otherIdx !== existingIdx) {
          const merged = prev.slice();
          merged[otherIdx] = {
            ...merged[otherIdx],
            quantity: merged[otherIdx].quantity + prev[existingIdx].quantity,
            price: newPrice, // keep latest price
            image: merged[otherIdx].image ?? newImage,
            finish: updatedItem.finish ?? merged[otherIdx].finish ?? null,
            set: selected.set,
            collector_number: selected.collector_number,
          };
          merged.splice(existingIdx, 1);
          return merged;
        } else {
          const clone = prev.slice();
          clone[existingIdx] = updatedItem;
          return clone;
        }
      });

      // Update watchlist entry (if any) to the new id to stay in sync
      setWatchlist((prev) =>
        prev.map((w) =>
          w.id === printPickerCard.id
            ? {
                ...w,
                id: selected.id,
                name: selected.name,
                set_name: selected.set_name,
                image: getCardImage(selected) ?? w.image,
                price: newPrice,
                finish: chosenFinishValue ?? w.finish ?? null,
              }
            : w
        )
      );
    }

    setPrintPickerOpen(false);
    setPrintPickerCard(null);
    setPrintPickerContext(null);
  };

  /* ----- Watchlist ----- */
  const isWatched = (id) => watchlist.some((w) => w.id === id);

  const openWatchConfig = (card) => {
    setWatchConfigCard(card);
    const existing = watchlist.find((w) => w.id === card.id);
    setTargetBuy(existing?.targetBuy != null ? String(existing.targetBuy) : '');
    setTargetSell(existing?.targetSell != null ? String(existing.targetSell) : '');
    setWatchConfigOpen(true);
  };

  const saveWatchConfig = () => {
    if (!watchConfigCard) return;
    const buy = targetBuy.trim() === '' ? null : Number(targetBuy);
    const sell = targetSell.trim() === '' ? null : Number(targetSell);

    setWatchlist((prev) => {
      const idx = prev.findIndex((w) => w.id === watchConfigCard.id);
      const base = {
        id: watchConfigCard.id,
        name: watchConfigCard.name,
        set_name: watchConfigCard.set_name,
        image: watchConfigCard.image,
        price: watchConfigCard.price ?? null,
        targetBuy: buy,
        targetSell: sell,
        finish: watchConfigCard.finish ?? null,
      };
      if (idx >= 0) {
        const clone = prev.slice();
        clone[idx] = { ...clone[idx], ...base };
        return clone;
      }
      return [base, ...prev];
    });

    setWatchConfigOpen(false);
    setWatchConfigCard(null);
    setTargetBuy('');
    setTargetSell('');
  };

  const removeFromWatchlist = (id) => {
    setWatchlist((prev) => prev.filter((w) => w.id !== id));
  };

  /* ----- Alerts (in-app) ----- */
  const runAlertScan = (updatedWatchlist = null) => {
    const wl = updatedWatchlist ?? watchlist;
    const now = new Date();
    const ts = now.toLocaleString();
    const newNotes = [];

    wl.forEach((w) => {
      const price = w.price != null ? Number(w.price) : null;
      if (price == null) return;

      if (w.targetBuy != null && price <= w.targetBuy) {
        const message = `${w.name} is ${fmtUSD(price)} (≤ target ${fmtUSD(w.targetBuy)}).`;
        const hash = `buy:${w.id}:${w.targetBuy}:${price}`;
        if (lastAlertHashRef.current !== hash) {
          newNotes.push({ id: `${w.id}-buy-${now.getTime()}`, title: 'Price Drop Opportunity', message, time: ts });
          lastAlertHashRef.current = hash;
        }
      }
      if (w.targetSell != null && price >= w.targetSell) {
        const message = `${w.name} is ${fmtUSD(price)} (≥ target ${fmtUSD(w.targetSell)}).`;
        const hash = `sell:${w.id}:${w.targetSell}:${price}`;
        if (lastAlertHashRef.current !== hash) {
          newNotes.push({ id: `${w.id}-sell-${now.getTime()}`, title: 'Price Spike Alert', message, time: ts });
          lastAlertHashRef.current = hash;
        }
      }
    });

    if (newNotes.length > 0) {
      setNotifications((prev) => [...newNotes, ...prev]);
    }
  };

  /* ----- Live price refresh + history ----- */
  const combinedIds = useMemo(() => {
    const all = new Set();
    collection.forEach((c) => all.add(c.id));
    watchlist.forEach((w) => all.add(w.id));
    return Array.from(all);
  }, [collection, watchlist]);

  const refreshPricesNow = async () => {
    if (combinedIds.length === 0) {
      setLastRefreshAt(new Date().toLocaleTimeString());
      return;
    }
    setRefreshingPrices(true);
    try {
      const results = await scryfallBatchFetchByIds(combinedIds);

      // Build updated lists and gather price updates for history
      const priceUpdates = [];

      setCollection((prev) =>
        prev.map((item) => {
          const c = results.get(item.id);
          if (!c) return item;
          const p = priceFromCard(c, item.finish ?? preferredFinish);
          if (p != null) priceUpdates.push({ id: item.id, price: p });
          return {
            ...item,
            price: p,
            image: item.image ?? getCardImage(c),
            set_name: c.set_name ?? item.set_name,
            rarity: c.rarity ?? item.rarity,
            oracle_id: c.oracle_id ?? item.oracle_id,
            set: c.set ?? item.set,
            collector_number: c.collector_number ?? item.collector_number,
          };
        })
      );

      let nextWatchlist = [];
      setWatchlist((prev) => {
        nextWatchlist = prev.map((w) => {
          const c = results.get(w.id);
          if (!c) return w;
          const p = priceFromCard(c, w.finish ?? preferredFinish);
          if (p != null) priceUpdates.push({ id: w.id, price: p });
          return { ...w, price: p, image: w.image ?? getCardImage(c) };
        });
        return nextWatchlist;
      });

      // Append to priceHistory (keep last 20 points)
      if (priceUpdates.length > 0) {
        const now = Date.now();
        setPriceHistory((prev) => {
          const copy = { ...prev };
          for (const { id, price } of priceUpdates) {
            const arr = Array.isArray(copy[id]) ? copy[id].slice() : [];
            const last = arr[arr.length - 1];
            if (!last || last.p !== price) {
              arr.push({ t: now, p: price });
              if (arr.length > 20) arr.shift();
              copy[id] = arr;
            }
          }
          return copy;
        });
      }

      setLastRefreshAt(new Date().toLocaleTimeString());

      // Auto alerts if enabled
      if (autoAlerts) runAlertScan(nextWatchlist);
    } catch (e) {
      console.error('Price refresh failed', e);
    } finally {
      setRefreshingPrices(false);
    }
  };

  // Initial refresh (after hydration) and when IDs/finish change
  useEffect(() => {
    if (!hydrated) return;
    refreshPricesNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, combinedIds.length, preferredFinish]);

  // Interval auto-refresh (in-app)
  useEffect(() => {
    if (!hydrated || !autoRefresh) return;
    const mins = Math.max(1, Math.min(60, Number(refreshMinutes) || 5));
    const id = setInterval(() => {
      refreshPricesNow();
    }, mins * 60 * 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, autoRefresh, refreshMinutes, combinedIds.length, autoAlerts, preferredFinish]);

  /* ----- Header ----- */
  const Header = () => (
    <View style={styles.header}>
      <Text style={styles.brandDot}>●</Text>
      <Text style={styles.brand}>CardIQ</Text>
    </View>
  );

  /* ----- “Top Movers” data ----- */
  const topMovers = useMemo(() => {
    const rows = [];
    for (const it of collection) {
      const series = priceHistory[it.id];
      if (!series || series.length < 2) continue;
      const first = series[0].p;
      const last = series[series.length - 1].p;
      if (first == null || first === 0) continue;
      const pct = ((last - first) / first) * 100;
      rows.push({
        item: it,
        pct,
        series: series.map((s) => s.p),
      });
    }
    rows.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
    return rows.slice(0, 5);
  }, [collection, priceHistory]);

  /* ====== Data Tools (Export / Import) ====== */
  const buildExportJSON = () =>
    JSON.stringify(
      {
        collection,
        watchlist,
        notifications,
        settings: { autoRefresh, autoAlerts, refreshMinutes, preferredFinish, enableBgAlerts },
        history: priceHistory,
        views: savedViews,
      },
      null,
      2
    );

  const escCSV = (v) => {
    if (v == null) return '';
    const s = String(v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  const buildExportCSV = () => {
    const header = ['id', 'name', 'set', 'set_name', 'collector_number', 'finish', 'quantity', 'price', 'oracle_id', 'tags'].join(
      ','
    );
    const rows = collection.map((it) => {
      const vals = [
        it.id,
        it.name,
        it.set,
        it.set_name,
        it.collector_number,
        it.finish ?? '',
        it.quantity ?? '',
        it.price ?? '',
        it.oracle_id ?? '',
        (it.tags || []).join(';'),
      ];
      return vals.map(escCSV).join(',');
    });
    return [header, ...rows].join('\n');
  };

  const doExport = (fmt) => {
    const txt = fmt === 'csv' ? buildExportCSV() : buildExportJSON();
    setExportFormat(fmt);
    setExportText(txt);
    setImportText('');
    setDataToolsOpen(true);
  };

  const importCSVToCollection = (txt) => {
    const lines = txt.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const headerLine = lines[0];
    const headers = headerLine.split(',').map((h) => h.trim().toLowerCase());
    const out = [];
    for (let r = 1; r < lines.length; r++) {
      const line = lines[r];
      // parse CSV with quotes
      const cells = [];
      let cur = '', inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (ch === ',' && !inQ) {
          cells.push(cur);
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur);
      const get = (key) => cells[headers.indexOf(key)];
      const tags = (get('tags') || '').split(';').map((t) => t.trim()).filter(Boolean);
      out.push({
        id: get('id') || Math.random().toString(36).slice(2),
        name: get('name') || 'Unknown',
        set: get('set') || '',
        set_name: get('set_name') || '',
        collector_number: get('collector_number') || '',
        finish: get('finish') || null,
        quantity: Number(get('quantity') || 1),
        price: toNumber(get('price')),
        oracle_id: get('oracle_id') || null,
        image: null,
        rarity: '',
        tags,
      });
    }
    return out;
  };

  const doImport = () => {
    const txt = importText.trim();
    if (!txt) {
      alert('Paste JSON or CSV first.');
      return;
    }
    try {
      if (txt.startsWith('{') || txt.startsWith('[')) {
        const json = JSON.parse(txt);
        if (json.collection) setCollection(Array.isArray(json.collection) ? json.collection : []);
        if (json.watchlist) setWatchlist(Array.isArray(json.watchlist) ? json.watchlist : []);
        if (json.notifications) setNotifications(Array.isArray(json.notifications) ? json.notifications : []);
        if (json.history) setPriceHistory(typeof json.history === 'object' ? json.history : {});
        if (json.views) setSavedViews(Array.isArray(json.views) ? json.views : []);
        if (json.settings) {
          setAutoRefresh(!!json.settings.autoRefresh);
          setAutoAlerts(!!json.settings.autoAlerts);
          setEnableBgAlerts(json.settings.enableBgAlerts ?? true);
          setRefreshMinutes(String(json.settings.refreshMinutes ?? '5'));
          const pref = json.settings.preferredFinish ?? 'auto';
          setPreferredFinish(FINISH_OPTIONS.includes(pref) ? pref : 'auto');
        }
        alert('Import complete (JSON).');
      } else {
        const items = importCSVToCollection(txt);
        setCollection((prev) => [...items, ...prev]);
        alert('Import complete (CSV to collection).');
      }
      setDataToolsOpen(false);
    } catch (e) {
      console.error(e);
      alert('Import failed. Check format.');
    }
  };

  /* ====== Batch Add (Decklist/CSV paste) ====== */
  function parseDecklist(text) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const entries = [];
    for (const line of lines) {
      let qty = 1;
      let rest = line;

      const m1 = line.match(/^(\d+)\s*[xX]?\s+(.+)$/); // "3 Lightning Bolt" / "3x Lightning Bolt"
      if (m1) { qty = Math.max(1, parseInt(m1[1])); rest = m1[2]; }
      else {
        const m2 = line.match(/^(.+),\s*(\d+)$/); // "Ragavan, 2"
        if (m2) { rest = m2[1]; qty = Math.max(1, parseInt(m2[2])); }
      }

      // optional "[SET #123]" or "(SET #123)" or "SET #123" at end
      let setHint = null, numHint = null;
      const hint =
        rest.match(/(?:\[|\()(?:([a-z0-9]{2,5}))?\s*#\s*([\da-z]+)\s*(?:\]|\))$/i) ||
        rest.match(/\b([a-z0-9]{2,5})\s*#\s*([\da-z]+)$/i);
      if (hint) {
        setHint = (hint[1] || '').toLowerCase();
        numHint = hint[2];
        rest = rest.replace(hint[0], '').trim().replace(/[()\[\]]$/,'').trim();
      }

      entries.push({ name: rest, qty, set: setHint, collector_number: numHint });
    }
    return entries;
  }

  const startBatchParse = async () => {
    const entries = parseDecklist(batchText);
    if (entries.length === 0) {
      alert('No recognizable lines. Example: "3 Lightning Bolt" or "Ragavan, 2" or "2 Ragavan (mh2 #138)".');
      return;
    }
    setBatchParsing(true);
    const items = [];
    for (const e of entries) {
      let data = null;
      if (e.set && e.collector_number) data = await scryfallBySetNum(e.set, e.collector_number);
      if (!data) {
        try {
          const res = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(e.name)}`);
          const json = await res.json();
          if (json?.object !== 'error') data = json;
        } catch {}
      }
      if (data) {
        const price = priceFromCard(data, preferredFinish);
        items.push({
          key: `${data.id}-${Math.random().toString(36).slice(2, 7)}`,
          id: data.id,
          name: data.name,
          set_name: data.set_name,
          rarity: data.rarity,
          image: getCardImage(data),
          price,
          oracle_id: data.oracle_id,
          finish: null,
          set: data.set,
          collector_number: data.collector_number,
          qty: e.qty,
          tags: [],
          _raw: data,
        });
      } else {
        items.push({
          key: `err-${Math.random().toString(36).slice(2, 7)}`,
          name: e.name,
          qty: e.qty,
          error: true,
          set: e.set,
          collector_number: e.collector_number,
        });
      }
    }
    setBatchItems(items);
    setBatchStep('review');
    setBatchParsing(false);
  };

  const commitBatchToCollection = () => {
    const valid = batchItems.filter((it) => !it.error && it.id);
    if (valid.length === 0) {
      alert('Nothing to add yet. Resolve or remove error rows.');
      return;
    }
    setCollection((prev) => {
      const arr = prev.slice();
      for (const it of valid) {
        const idx = arr.findIndex((x) => x.id === it.id);
        if (idx >= 0) {
          arr[idx] = {
            ...arr[idx],
            quantity: (arr[idx].quantity || 0) + (it.qty || 1),
            price: it.price ?? arr[idx].price,
          };
        } else {
          const { qty, _raw, ...rest } = it;
          arr.unshift({ ...rest, quantity: qty || 1 });
        }
      }
      return arr;
    });

    setBatchOpen(false);
    setBatchItems([]);
    setBatchText('');
    setBatchStep('paste');
  };

  /* ====== Tags / Filters / Saved Views ====== */
  const allTags = useMemo(() => {
    const s = new Set();
    collection.forEach((it) => (it.tags || []).forEach((t) => s.add(t)));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [collection]);

  const getPctChange = (it) => {
    const s = priceHistory[it.id];
    if (!s || s.length < 2) return 0;
    const first = s[0].p;
    const last = s[s.length - 1].p;
    if (!first) return 0;
    return ((last - first) / first) * 100;
  };

  const filteredCollection = useMemo(() => {
    let arr = collection.slice();

    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      arr = arr.filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          (it.set_name || '').toLowerCase().includes(q) ||
          (it.set || '').toLowerCase().includes(q)
      );
    }

    if (filterFinish !== 'any') {
      arr = arr.filter((it) => (it.finish ?? 'auto') === filterFinish);
    }

    if (filterWatchedOnly) {
      const watchedIds = new Set(watchlist.map((w) => w.id));
      arr = arr.filter((it) => watchedIds.has(it.id));
    }

    if (filterTag) {
      arr = arr.filter((it) => Array.isArray(it.tags) && it.tags.includes(filterTag));
    }

    arr.sort((a, b) => {
      switch (sortKey) {
        case 'price': return (b.price || 0) - (a.price || 0);
        case 'qty': return (b.quantity || 0) - (a.quantity || 0);
        case 'pct': return getPctChange(b) - getPctChange(a);
        default: return a.name.localeCompare(b.name);
      }
    });

    return arr;
  }, [collection, searchText, filterFinish, filterWatchedOnly, filterTag, sortKey, priceHistory, watchlist]);

  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [tagEditorItem, setTagEditorItem] = useState(null);
  const [tagEditorText, setTagEditorText] = useState('');

  const openTagEditor = (item) => {
    setTagEditorItem(item);
    setTagEditorText((item.tags || []).join(', '));
    setTagEditorOpen(true);
  };
  const saveTagsForItem = () => {
    const tags = tagEditorText.split(',').map((t) => t.trim()).filter(Boolean);
    setCollection((prev) => prev.map((x) => (x.id === tagEditorItem.id ? { ...x, tags } : x)));
    setTagEditorOpen(false);
    setTagEditorItem(null);
  };

  const saveCurrentView = () => {
    const view = {
      id: `v-${Date.now()}`,
      name: `View ${savedViews.length + 1}`,
      filters: { searchText, filterFinish, filterWatchedOnly, filterTag, sortKey },
    };
    setSavedViews((prev) => [view, ...prev].slice(0, 20));
  };
  const applyView = (v) => {
    setSearchText(v.filters.searchText || '');
    setFilterFinish(v.filters.filterFinish || 'any');
    setFilterWatchedOnly(!!v.filters.filterWatchedOnly);
    setFilterTag(v.filters.filterTag || null);
    setSortKey(v.filters.sortKey || 'name');
  };
  const deleteView = (id) => setSavedViews((prev) => prev.filter((v) => v.id !== id));

  /* ====== AI Coach (foundation) ====== */
  const nowStamp = () => new Date().toLocaleString();

  function coachStub(prompt, { collection, watchlist, priceHistory }) {
    const lines = [];

    // Near targets
    const near = watchlist
      .map((w) => {
        const price = Number(w.price ?? NaN);
        const distBuy = w.targetBuy != null && price ? (price - w.targetBuy) / (w.targetBuy || 1) : null;
        const distSell = w.targetSell != null && price ? (w.targetSell - price) / (w.targetSell || 1) : null;
        return { w, price, distBuy, distSell };
      })
      .filter((x) => x.price && (x.distBuy != null || x.distSell != null))
      .sort((a, b) => {
        const aMin = Math.min(
          a.distBuy != null ? Math.abs(a.distBuy) : Infinity,
          a.distSell != null ? Math.abs(a.distSell) : Infinity
        );
        const bMin = Math.min(
          b.distBuy != null ? Math.abs(b.distBuy) : Infinity,
          b.distSell != null ? Math.abs(b.distSell) : Infinity
        );
        return aMin - bMin;
      })
      .slice(0, 3);

    if (near.length) {
      lines.push(`🎯 **Near targets:**`);
      near.forEach(({ w, price }) => {
        const parts = [`${w.name} — ${w.set_name || ''}`.trim(), `now ${fmtUSD(price)}`];
        if (w.targetBuy != null) parts.push(`buy ≤ ${fmtUSD(w.targetBuy)}`);
        if (w.targetSell != null) parts.push(`sell ≥ ${fmtUSD(w.targetSell)}`);
        lines.push(`• ${parts.join(' • ')}`);
      });
    }

    // Top mover
    let best = null;
    collection.forEach((it) => {
      const s = priceHistory[it.id];
      if (!s || s.length < 2) return;
      const first = s[0].p,
        last = s[s.length - 1].p;
      if (!first) return;
      const pct = ((last - first) / first) * 100;
      if (!best || Math.abs(pct) > Math.abs(best.pct)) best = { it, pct };
    });
    if (best) {
      lines.push(
        `📈 **Top mover:** ${best.it.name} (${(best.it.set || '').toUpperCase()} #${best.it.collector_number || '—'}) ` +
          `${best.pct >= 0 ? 'up' : 'down'} ${Math.abs(best.pct).toFixed(1)}%`
      );
    }

    if (collection.length === 0) {
      lines.push(`🧭 Add a few cards via Scanner or manual entry to unlock personalized guidance.`);
    } else {
      lines.push(`✅ Suggestions: set alerts for your top 3 cards by value, and refresh prices to update signals.`);
    }

    if (lines.length === 0) lines.push(`(No specific insights yet — add a watchlist target or refresh prices.)`);
    return lines.join('\n');
  }

  const handleCoachSend = async (textFromTemplate) => {
    const text = (textFromTemplate ?? coachInput).trim();
    if (!text || coachBusy) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text, time: nowStamp() };
    setCoachMessages((prev) => [...prev, userMsg]);
    setCoachInput('');
    setCoachBusy(true);

    try {
      const replyText = coachStub(text, { collection, watchlist, priceHistory });
      const botMsg = { id: `b-${Date.now()}`, role: 'assistant', text: replyText, time: nowStamp() };
      setCoachMessages((prev) => [...prev, botMsg]);
    } catch (e) {
      console.error(e);
      const errMsg = { id: `e-${Date.now()}`, role: 'assistant', text: 'Sorry—something went wrong.', time: nowStamp() };
      setCoachMessages((prev) => [...prev, errMsg]);
    } finally {
      setCoachBusy(false);
    }
  };

  /* ----- Screens ----- */
  const renderDashboard = () => (
    <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <DashboardCard title="Collection Value" subtitle={lastRefreshAt ? `Updated ${lastRefreshAt}` : 'Loading…'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.dashboardMetric}>
            {fmtUSD(collection.reduce((s, it) => (it.price != null ? s + it.price * it.quantity : s), 0))}
          </Text>
          {refreshingPrices ? <ActivityIndicator size="small" color={colors.accent} /> : null}
        </View>
        <Text style={styles.dashboardChange}>↑ 0.0% (past 7 days)</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <TouchableOpacity style={styles.primaryButton} onPress={refreshPricesNow}>
            <Text style={styles.primaryButtonText}>Refresh Prices Now</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => runAlertScan()}>
            <Text style={styles.secondaryButtonText}>Run Alert Scan</Text>
          </TouchableOpacity>
        </View>
      </DashboardCard>

      <DashboardCard title="Top Movers" subtitle="Your biggest price changes">
        {topMovers.length === 0 ? (
          <Text style={styles.placeholderText}>No movement yet — prices will populate over time.</Text>
        ) : (
          topMovers.map((m) => (
            <View key={m.item.id} style={styles.moverRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.moverName} numberOfLines={1}>
                  {m.item.name}
                </Text>
                <Text style={styles.moverMeta} numberOfLines={1}>
                  {(m.item.set || '').toUpperCase()} #{m.item.collector_number || '—'} • {fmtUSD(m.item.price)}
                </Text>
              </View>
              <Sparkline values={m.series} />
              <Text style={[styles.moverPct, { color: m.pct >= 0 ? colors.accent : '#ef4444' }]}>
                {m.pct >= 0 ? '▲' : '▼'} {Math.abs(m.pct).toFixed(1)}%
              </Text>
            </View>
          ))
        )}
      </DashboardCard>

      <DashboardCard title="Watchlist Overview" subtitle="Cards you’re tracking">
        {watchlist.length === 0 ? (
          <Text style={styles.placeholderText}>No watchlist items yet.</Text>
        ) : (
          watchlist.map((w) => (
            <View key={w.id} style={styles.watchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.watchName}>{w.name}</Text>
                <Text style={styles.watchMeta}>
                  {w.set_name ?? ''} • Current: {fmtUSD(w.price)}
                  {w.finish ? ` • Finish: ${friendlyFinish(w.finish)}` : ''}
                </Text>
                <Text style={styles.watchTargets}>
                  Buy ≤ {w.targetBuy != null ? fmtUSD(w.targetBuy) : '—'} • Sell ≥{' '}
                  {w.targetSell != null ? fmtUSD(w.targetSell) : '—'}
                </Text>
              </View>
              <TouchableOpacity style={styles.watchEditBtn} onPress={() => openWatchConfig(w)}>
                <Text style={styles.watchEditText}>Edit</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </DashboardCard>
    </ScrollView>
  );

  const renderScanner = () => (
    <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Card Scanner</Text>

      <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
        <TouchableOpacity style={[styles.primaryButton, { flex: 1 }]} onPress={pickImage}>
          <Text style={styles.primaryButtonText}>Upload Card</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.secondaryButton, { flex: 1, opacity: image ? 1 : 0.6 }]}
          onPress={recognizeImage}
          disabled={!image || recognizing}
        >
          <Text style={styles.secondaryButtonText}>{recognizing ? 'Recognizing…' : 'Recognize Image'}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.orText}>OR</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter card name manually"
        placeholderTextColor={colors.muted}
        value={manualEntry}
        onChangeText={fetchSuggestions}
      />
      <TouchableOpacity style={styles.secondaryButton} onPress={handleManualSubmit}>
        <Text style={styles.secondaryButtonText}>Submit Entry</Text>
      </TouchableOpacity>

      {suggestions.length > 0 && (
        <View style={styles.suggestionBox}>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={suggestions}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.suggestionItem}
                onPress={() => {
                  setManualEntry(item.name);
                  setSuggestions([]);
                }}
              >
                <Text style={{ color: colors.text }}>{item.name}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {image ? <Image source={{ uri: image }} style={styles.image} /> : null}

      {lastCardFetched ? (
        <View style={styles.resultBox}>
          <Text style={styles.resultTitle}>{lastCardFetched.name}</Text>
          {lastCardFetched.image ? <Image source={{ uri: lastCardFetched.image }} style={styles.resultImage} /> : null}
          <Text style={{ color: colors.subtext, marginTop: 6 }}>Current Price: {fmtUSD(lastCardFetched.price)}</Text>

          {/* Badges for last fetched */}
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {(lastCardFetched.set || '').toUpperCase()} #{lastCardFetched.collector_number || '—'}
              </Text>
            </View>
            {lastCardFetched.finish ? (
              <View style={[styles.badge, styles.badgeAccent]}>
                <Text style={styles.badgeText}>Finish: {friendlyFinish(lastCardFetched.finish)}</Text>
              </View>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignSelf: 'stretch' }}>
            <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={() => openWatchConfig(lastCardFetched)}>
              <Text style={styles.secondaryButtonText}>Add to Watchlist ★</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={() => openPrintingPicker(lastCardFetched)}>
              <Text style={styles.secondaryButtonText}>Choose Printing</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );

  const renderCollection = () => (
    <ScrollView contentContainerStyle={styles.collectionContainer} keyboardShouldPersistTaps="handled">
      {/* Top actions */}
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={() => setBatchOpen(true)}>
          <Text style={styles.secondaryButtonText}>Batch Add</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={() => setFiltersOpen((v) => !v)}>
          <Text style={styles.secondaryButtonText}>{filtersOpen ? 'Hide Filters' : 'Show Filters'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={() => setDataToolsOpen(true)}>
          <Text style={styles.secondaryButtonText}>Data Tools</Text>
        </TouchableOpacity>
      </View>

      {/* Filters panel */}
      {filtersOpen && (
        <View style={styles.filterPanel}>
          <TextInput
            style={[styles.input, { marginBottom: 8 }]}
            placeholder="Search name/set…"
            placeholderTextColor={colors.muted}
            value={searchText}
            onChangeText={setSearchText}
          />

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {['name', 'price', 'qty', 'pct'].map((k) => (
              <TouchableOpacity
                key={k}
                onPress={() => setSortKey(k)}
                style={[styles.filterPill, sortKey === k && styles.filterPillActive]}
              >
                <Text style={[styles.filterPillText, sortKey === k && styles.filterPillTextActive]}>
                  Sort: {k.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.filterLabel}>Finish</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            {['any', 'nonfoil', 'foil', 'etched'].map((opt) => (
              <TouchableOpacity
                key={opt}
                onPress={() => setFilterFinish(opt)}
                style={[styles.finishPill, filterFinish === opt && styles.finishPillActive]}
              >
                <Text style={[styles.finishPillText, filterFinish === opt && styles.finishPillTextActive]}>
                  {opt === 'any' ? 'Any' : friendlyFinish(opt)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <Switch value={filterWatchedOnly} onValueChange={setFilterWatchedOnly} />
            <Text style={{ color: colors.subtext }}>Watched only</Text>
          </View>

          {allTags.length > 0 && (
            <>
              <Text style={styles.filterLabel}>Tags</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setFilterTag(null)}
                  style={[styles.tagChip, !filterTag && styles.tagChipActive]}
                >
                  <Text style={[styles.tagChipText, !filterTag && styles.tagChipTextActive]}>All</Text>
                </TouchableOpacity>
                {allTags.map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setFilterTag(t)}
                    style={[styles.tagChip, filterTag === t && styles.tagChipActive]}
                  >
                    <Text style={[styles.tagChipText, filterTag === t && styles.tagChipTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={saveCurrentView}>
              <Text style={styles.secondaryButtonText}>Save View</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryButton, { flex: 1 }]}
              onPress={() => {
                setSearchText(''); setFilterFinish('any'); setFilterWatchedOnly(false); setFilterTag(null); setSortKey('name');
              }}
            >
              <Text style={styles.secondaryButtonText}>Clear Filters</Text>
            </TouchableOpacity>
          </View>

          {savedViews.length > 0 && (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.filterLabel}>Saved Views</Text>
              {savedViews.map((v) => (
                <View key={v.id} style={styles.savedViewRow}>
                  <TouchableOpacity style={[styles.templateBtn, { flex: 1 }]} onPress={() => applyView(v)}>
                    <Text style={styles.templateBtnText}>{v.name}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.removeButton, { marginTop: 0 }]} onPress={() => deleteView(v.id)}>
                    <Text style={{ color: colors.text }}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <Text style={styles.title}>My Collection</Text>

      <View style={styles.summaryBox}>
        <Text style={styles.summaryText}>Unique cards: {collection.length}</Text>
        <Text style={styles.summaryText}>
          Total quantity: {collection.reduce((sum, item) => sum + item.quantity, 0)}
        </Text>
        <Text style={styles.summaryText}>
          Estimated value:{' '}
          {fmtUSD(collection.reduce((sum, it) => (it.price != null ? sum + it.price * it.quantity : sum), 0))}
        </Text>
        {collection.length > 0 ? (
          <Text style={styles.summaryText}>
            Top card: {collection.slice().sort((a, b) => b.quantity - a.quantity)[0].name}
          </Text>
        ) : null}
      </View>

      {filteredCollection.length === 0 ? (
        <Text style={styles.emptyText}>No items match your filters.</Text>
      ) : (
        <FlatList
          data={filteredCollection}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            const watched = isWatched(item.id);
            const pct = getPctChange(item);
            const wlEntry = watchlist.find((w) => w.id === item.id);
            const near =
              (wlEntry?.targetSell != null && item.price >= wlEntry.targetSell * 0.9) ||
              (wlEntry?.targetBuy != null && item.price <= wlEntry.targetBuy * 1.1);

            return (
              <View style={styles.collectionItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.collectionName}>{item.name}</Text>
                  <Text style={styles.collectionDetail}>
                    {item.set_name} • {item.rarity?.toUpperCase?.() || item.rarity}
                  </Text>
                  <Text style={styles.collectionDetail}>
                    Qty: {item.quantity} {item.price != null ? `• ${fmtUSD(item.price * item.quantity)}` : ''}
                  </Text>

                  {/* Printing & Finish badges */}
                  <View style={styles.badgeRow}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {(item.set || '').toUpperCase()} #{item.collector_number || '—'}
                      </Text>
                    </View>
                    {item.finish ? (
                      <View style={[styles.badge, styles.badgeAccent]}>
                        <Text style={styles.badgeText}>Finish: {friendlyFinish(item.finish)}</Text>
                      </View>
                    ) : null}
                    {near ? (
                      <View style={[styles.badge, styles.badgeAccent]}>
                        <Text style={styles.badgeText}>Near target</Text>
                      </View>
                    ) : null}
                    {pct ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {pct >= 0 ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%
                        </Text>
                      </View>
                    ) : null}
                    {(item.tags || []).map((t) => (
                      <View key={t} style={styles.tagBadge}>
                        <Text style={styles.tagBadgeText}>{t}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <TouchableOpacity
                      onPress={() => (watched ? removeFromWatchlist(item.id) : openWatchConfig(item))}
                      style={[styles.watchStarBtn, watched && styles.watchStarBtnActive]}
                    >
                      <Text style={[styles.watchStarText, watched && styles.watchStarTextActive]}>
                        {watched ? '★' : '☆'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.watchEditBtn} onPress={() => openPrintingPicker(item)}>
                      <Text style={styles.watchEditText}>Printing</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.watchEditBtn} onPress={() => openTagEditor(item)}>
                      <Text style={styles.watchEditText}>Tags</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity style={styles.removeButton} onPress={() => removeFromCollection(item.id)}>
                    <Text style={{ color: colors.text }}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </ScrollView>
  );

  const renderNotifications = () => (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
        <TouchableOpacity style={[styles.primaryButton, { flex: 1 }]} onPress={refreshPricesNow}>
          <Text style={styles.primaryButtonText}>Refresh Prices Now</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.secondaryButton, { flex: 1 }]} onPress={() => runAlertScan()}>
          <Text style={styles.secondaryButtonText}>Run Alert Scan</Text>
        </TouchableOpacity>
      </View>

      {notifications.length === 0 ? (
        <NotificationItem title="No Notifications" message="You don’t have any notifications yet." time="" />
      ) : (
        notifications.map((n) => <NotificationItem key={n.id} title={n.title} message={n.message} time={n.time} />)
      )}
    </ScrollView>
  );
  
  const MarketRow = ({ item, rightText }) => (
  <View style={styles.marketRow}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
      {item?.image ? <Image source={{ uri: item.image }} style={styles.marketThumb} /> : <View style={styles.marketThumb} />}
      <View style={{ flex: 1 }}>
        <Text style={styles.marketName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.marketMeta} numberOfLines={1}>
          {(item.set || '').toUpperCase()} #{item.collector_number || '—'}
        </Text>
      </View>
    </View>
    <Text style={styles.marketRight}>{rightText}</Text>
  </View>
);

const SectionHeader = ({ title, subtitle }) => (
  <View style={{ marginBottom: 6 }}>
    <Text style={styles.dashboardCardTitle}>{title}</Text>
    {subtitle ? <Text style={styles.dashboardCardSubtitle}>{subtitle}</Text> : null}
  </View>
);

const renderMarket = () => (
  <ScrollView contentContainerStyle={styles.screenContent}>
    <DashboardCard title="Market Overview" subtitle={market.lastUpdated ? `Updated ${market.lastUpdated}` : 'Loading…'}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TouchableOpacity style={[styles.secondaryButton, { flex: 1, opacity: marketLoading ? 0.7 : 1 }]} onPress={loadMarket} disabled={marketLoading}>
          <Text style={styles.secondaryButtonText}>{marketLoading ? 'Refreshing…' : 'Refresh'}</Text>
        </TouchableOpacity>
      </View>
    </DashboardCard>

    {/* Daily Movers */}
    <DashboardCard title="Daily Movers (Paper)">
      {market.dailyWinners.length === 0 && market.dailyLosers.length === 0 ? (
        <Text style={styles.placeholderText}>
          Connect a movers provider (e.g., Goldfish via backend). Showing other insights below.
        </Text>
      ) : (
        <>
          <SectionHeader title="Top Winners" />
          {market.dailyWinners.slice(0, 3).map((c) => (
            <MarketRow key={c.id} item={c} rightText={`${c.delta_pct > 0 ? '▲' : '▼'} ${Math.abs(c.delta_pct).toFixed(1)}%`} />
          ))}
          <View style={{ height: 6 }} />
          <SectionHeader title="Top Losers" />
          {market.dailyLosers.slice(0, 3).map((c) => (
            <MarketRow key={c.id} item={c} rightText={`${c.delta_pct > 0 ? '▲' : '▼'} ${Math.abs(c.delta_pct).toFixed(1)}%`} />
          ))}
        </>
      )}
    </DashboardCard>

    {/* Weekly Movers */}
    <DashboardCard title="Weekly Movers (Paper)">
      {market.weeklyWinners.length === 0 && market.weeklyLosers.length === 0 ? (
        <Text style={styles.placeholderText}>Provider not configured yet.</Text>
      ) : (
        <>
          <SectionHeader title="Top Winners" />
          {market.weeklyWinners.slice(0, 3).map((c) => (
            <MarketRow key={c.id} item={c} rightText={`${c.delta_pct > 0 ? '▲' : '▼'} ${Math.abs(c.delta_pct).toFixed(1)}%`} />
          ))}
          <View style={{ height: 6 }} />
          <SectionHeader title="Top Losers" />
          {market.weeklyLosers.slice(0, 3).map((c) => (
            <MarketRow key={c.id} item={c} rightText={`${c.delta_pct > 0 ? '▲' : '▼'} ${Math.abs(c.delta_pct).toFixed(1)}%`} />
          ))}
        </>
      )}
    </DashboardCard>

    {/* Top Expensive Today */}
    <DashboardCard title="Top Expensive Today" subtitle="Highest paper prices right now">
      {market.topExpensive.length === 0 ? (
        <Text style={styles.placeholderText}>Loading…</Text>
      ) : (
        market.topExpensive.map((c) => (
          <MarketRow key={c.id} item={c} rightText={fmtUSD(c.price)} />
        ))
      )}
    </DashboardCard>

    {/* EDHREC Trending */}
    <DashboardCard title="EDHREC Trending" subtitle="Commander popularity (proxy for casual demand)">
      {market.edhrecTrending.length === 0 ? (
        <Text style={styles.placeholderText}>Loading…</Text>
      ) : (
        market.edhrecTrending.map((c) => (
          <MarketRow key={c.id} item={c} rightText={fmtUSD(c.price)} />
        ))
      )}
    </DashboardCard>

    {/* Upcoming Sets */}
    <DashboardCard title="Upcoming Sets">
      {market.upcomingSets.length === 0 ? (
        <Text style={styles.placeholderText}>Loading…</Text>
      ) : (
        market.upcomingSets.map((s) => (
          <View key={s.code} style={styles.marketSetRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.marketName}>{s.name}</Text>
              <Text style={styles.marketMeta}>
                {s.set_type?.replaceAll('_', ' ') || 'set'} • Releases {s.released_at}
              </Text>
            </View>
          </View>
        ))
      )}
    </DashboardCard>
  </ScrollView>
);


  const renderCoach = () => {
    const templates = [
      'What should I sell to get $150?',
      'Any cards near my buy/sell targets?',
      'Show my top movers this week.',
      'Find 3 underpriced printings to watch.',
    ];

    return (
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>CardIQ Coach (Beta)</Text>

          {/* Quick prompts */}
          <View style={styles.templateRow}>
            {templates.map((t) => (
              <TouchableOpacity key={t} style={styles.templateBtn} onPress={() => handleCoachSend(t)}>
                <Text style={styles.templateBtnText}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Messages */}
          <View style={styles.chatContainer}>
            {coachMessages.length === 0 ? (
              <Text style={styles.placeholderText}>
                Ask something like “Any cards near my sell targets?” — I’ll analyze your watchlist & history.
              </Text>
            ) : (
              coachMessages.map((m) => (
                <View key={m.id} style={[styles.chatBubble, m.role === 'user' ? styles.chatUser : styles.chatBot]}>
                  <Text style={styles.chatText}>{m.text}</Text>
                  <Text style={styles.chatTime}>{m.time}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>

        {/* Input bar */}
        <View style={styles.chatInputBar}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
            placeholder="Ask CardIQ…"
            placeholderTextColor={colors.muted}
            value={coachInput}
            onChangeText={setCoachInput}
            editable={!coachBusy}
          />
          <TouchableOpacity
            style={[styles.primaryButton, { marginLeft: 8, opacity: coachBusy ? 0.7 : 1 }]}
            disabled={coachBusy}
            onPress={() => handleCoachSend()}
          >
            <Text style={styles.primaryButtonText}>{coachBusy ? 'Thinking…' : 'Send'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return renderDashboard();
      case 'scan': return renderScanner();
      case 'collection': return renderCollection();
      case 'notifications': return renderNotifications();
      case 'coach': return renderCoach();
	  case 'market': return renderMarket();
      default: return renderDashboard();
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.brandDot}>●</Text>
          <Text style={styles.brand}>CardIQ</Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabBar}>
          {[
            { key: 'dashboard', label: 'Dashboard', emoji: '🧭' },
            { key: 'scan', label: 'Scanner', emoji: '🖼️' },
            { key: 'collection', label: 'My Collection', emoji: '📦' },
            { key: 'notifications', label: 'Notifications', emoji: '🔔' },
            { key: 'coach', label: 'AI Coach', emoji: '🤖' },
			{ key: 'market', label: 'Market', emoji: '💹' },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabButton, activeTab === t.key && styles.activeTab]}
              onPress={() => setActiveTab(t.key)}
            >
              <Text style={[styles.tabButtonText, activeTab === t.key && styles.activeTabText]}>
                {t.emoji} {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Screen content */}
        {renderContent()}

        {/* Floating gear */}
        {!settingsOpen && (
          <TouchableOpacity
            onPress={() => setSettingsOpen(true)}
            style={styles.sideButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
          >
            <Text style={styles.sideButtonText}>⚙️</Text>
          </TouchableOpacity>
        )}

        {/* Settings Modal */}
        <Modal visible={settingsOpen} animationType="slide" onRequestClose={() => setSettingsOpen(false)} transparent>
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>Settings</Text>
                <TouchableOpacity onPress={() => setSettingsOpen(false)} style={styles.closeButton}>
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.settingsContainer} keyboardShouldPersistTaps="handled">
                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Theme</Text>
                  <Text style={styles.settingsValue}>Gray + Orange</Text>
                </View>

                {/* Preferred Finish */}
                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Preferred Finish</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {FINISH_OPTIONS.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => setPreferredFinish(opt)}
                        style={[styles.finishPill, preferredFinish === opt && styles.finishPillActive]}
                      >
                        <Text style={[styles.finishPillText, preferredFinish === opt && styles.finishPillTextActive]}>
                          {opt === 'auto' ? 'Auto' : opt[0].toUpperCase() + opt.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={styles.helperText}>Prices will use your chosen finish when available.</Text>
                </View>

                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Auto Refresh Prices (in app)</Text>
                  <View style={styles.row}>
                    <Switch value={autoRefresh} onValueChange={setAutoRefresh} />
                    <Text style={styles.settingsValue}>{autoRefresh ? 'On' : 'Off'}</Text>
                  </View>
                </View>

                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Refresh Interval (minutes)</Text>
                  <TextInput
                    style={[styles.input, { width: 120 }]}
                    keyboardType="number-pad"
                    placeholder="5"
                    placeholderTextColor={colors.muted}
                    value={refreshMinutes}
                    onChangeText={setRefreshMinutes}
                  />
                </View>

                {/* NEW: Background Alerts */}
                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Background Alerts (when app closed)</Text>
                  <View style={styles.row}>
                    <Switch value={enableBgAlerts} onValueChange={setEnableBgAlerts} />
                    <Text style={styles.settingsValue}>{enableBgAlerts ? 'On' : 'Off'}</Text>
                  </View>
                  <Text style={styles.helperText}>
                    Uses the same interval. iOS schedules opportunistically; Android runs ≈every {Math.max(
                      BG_MINUTES_FLOOR,
                      Number(refreshMinutes) || BG_MINUTES_FLOOR
                    )}m.
                  </Text>
                </View>

                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Auto Alerts on Refresh</Text>
                  <View style={styles.row}>
                    <Switch value={autoAlerts} onValueChange={setAutoAlerts} />
                    <Text style={styles.settingsValue}>{autoAlerts ? 'On' : 'Off'}</Text>
                  </View>
                </View>

                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Price Source</Text>
                  <Text style={styles.settingsValue}>Scryfall (usd / usd_foil / usd_etched)</Text>
                </View>

                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Last Updated</Text>
                  <Text style={styles.settingsValue}>{lastRefreshAt ?? '—'}</Text>
                </View>

                <TouchableOpacity style={styles.primaryButton} onPress={refreshPricesNow}>
                  <Text style={styles.primaryButtonText}>Refresh Prices Now</Text>
                </TouchableOpacity>

                {/* Data Tools */}
                <View style={[styles.settingsItem, { borderBottomWidth: 0, marginTop: 12 }]}>
                  <Text style={styles.settingsLabel}>Data Tools</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    <TouchableOpacity style={styles.secondaryButton} onPress={() => doExport('json')}>
                      <Text style={styles.secondaryButtonText}>Export JSON</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.secondaryButton} onPress={() => doExport('csv')}>
                      <Text style={styles.secondaryButtonText}>Export CSV</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.secondaryButton, { backgroundColor: colors.accentBg, borderColor: colors.accentBorder }]}
                      onPress={() => {
                        setExportText('');
                        setImportText('');
                        setDataToolsOpen(true);
                      }}
                    >
                      <Text style={styles.secondaryButtonText}>Import</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Danger Zone */}
                <View style={[styles.settingsItem, { borderBottomWidth: 0, marginTop: 12 }]}>
                  <Text style={styles.dangerTitle}>Danger Zone</Text>
                  <Text style={styles.dangerNote}>
                    This removes your saved collection, watchlist, notifications, and settings from this device.
                  </Text>

                  <TouchableOpacity
                    onPress={() => setConfirmClearOpen(true)}
                    style={[styles.closeButton, { backgroundColor: '#ef4444', marginTop: 10 }]}
                  >
                    <Text style={styles.closeButtonText}>Clear All Data</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Data Tools Modal */}
        <Modal visible={dataToolsOpen} animationType="slide" onRequestClose={() => setDataToolsOpen(false)} transparent>
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>Data Tools ({exportFormat.toUpperCase()})</Text>
                <TouchableOpacity onPress={() => setDataToolsOpen(false)} style={styles.closeButton}>
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={styles.settingsContainer} keyboardShouldPersistTaps="handled">
                {exportText ? (
                  <>
                    <Text style={styles.settingsLabel}>Export — copy this text:</Text>
                    <TextInput
                      style={[styles.input, { minHeight: 180, textAlignVertical: 'top' }]}
                      multiline
                      value={exportText}
                      onChangeText={setExportText}
                    />
                  </>
                ) : null}

                <Text style={[styles.settingsLabel, { marginTop: 10 }]}>Import — paste JSON or CSV:</Text>
                <TextInput
                  style={[styles.input, { minHeight: 180, textAlignVertical: 'top' }]}
                  multiline
                  value={importText}
                  onChangeText={setImportText}
                  placeholder="Paste JSON export or CSV here…"
                  placeholderTextColor={colors.muted}
                />
                <TouchableOpacity style={[styles.primaryButton, { marginTop: 8 }]} onPress={doImport}>
                  <Text style={styles.primaryButtonText}>Import</Text>
                </TouchableOpacity>
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Watchlist Config Modal */}
        <Modal
          visible={watchConfigOpen}
          animationType="slide"
          onRequestClose={() => setWatchConfigOpen(false)}
          transparent
        >
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>
                  {watchConfigCard ? `Watch: ${watchConfigCard.name}` : 'Watchlist'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {watchConfigCard ? (
                    <TouchableOpacity
                      onPress={() => {
                        removeFromWatchlist(watchConfigCard.id);
                        setWatchConfigOpen(false);
                      }}
                      style={[styles.closeButton, { backgroundColor: '#ef4444' }]}
                    >
                      <Text style={styles.closeButtonText}>Remove</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity onPress={() => setWatchConfigOpen(false)} style={styles.closeButton}>
                    <Text style={styles.closeButtonText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.settingsContainer}>
                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Target Buy (≤)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    placeholder="e.g., 12.50"
                    placeholderTextColor={colors.muted}
                    value={targetBuy}
                    onChangeText={setTargetBuy}
                  />
                </View>
                <View style={styles.settingsItem}>
                  <Text style={styles.settingsLabel}>Target Sell (≥)</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="decimal-pad"
                    placeholder="e.g., 25.00"
                    placeholderTextColor={colors.muted}
                    value={targetSell}
                    onChangeText={setTargetSell}
                  />
                </View>

                <TouchableOpacity style={styles.primaryButton} onPress={saveWatchConfig}>
                  <Text style={styles.primaryButtonText}>Save</Text>
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Printing Picker Modal */}
        <Modal
          visible={printPickerOpen}
          animationType="slide"
          onRequestClose={() => setPrintPickerOpen(false)}
          transparent
        >
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>
                  {printPickerCard ? `Choose Printing: ${printPickerCard.name}` : 'Choose Printing'}
                </Text>
                <TouchableOpacity onPress={() => setPrintPickerOpen(false)} style={styles.closeButton}>
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.settingsContainer, { paddingTop: 12 }]}>
                {/* Finish choice row */}
                <Text style={styles.settingsLabel}>Finish</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  {FINISH_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => setPrintFinishChoice(opt)}
                      style={[styles.finishPill, printFinishChoice === opt && styles.finishPillActive]}
                    >
                      <Text
                        style={[styles.finishPillText, printFinishChoice === opt && styles.finishPillTextActive]}
                      >
                        {opt === 'auto' ? 'Auto' : opt[0].toUpperCase() + opt.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {printPickerLoading ? (
                  <ActivityIndicator size="large" color={colors.accent} />
                ) : printPickerList.length === 0 ? (
                  <Text style={styles.placeholderText}>No printings found.</Text>
                ) : (
                  <FlatList
                    data={printPickerList}
                    keyExtractor={(it) => it.id}
                    renderItem={({ item }) => {
                      const p =
                        priceFromCard(
                          item,
                          printFinishChoice === 'auto' ? preferredFinish : printFinishChoice
                        ) ?? null;
                      return (
                        <TouchableOpacity onPress={() => applyPrintingSelection(item)} style={styles.printRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.printName} numberOfLines={1}>
                              {item.set_name} ({item.set?.toUpperCase?.()})
                            </Text>
                            <Text style={styles.printMeta} numberOfLines={1}>
                              #{item.collector_number} • {item.released_at || '—'}
                            </Text>
                            <Text style={styles.printFinishes}>
                              Finishes: {(item.finishes || []).join(', ') || '—'}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={styles.printPrice}>{fmtUSD(p)}</Text>
                            <Text style={styles.printChoose}>Tap to choose</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    }}
                  />
                )}
              </View>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Batch Add Modal */}
        <Modal visible={batchOpen} animationType="slide" onRequestClose={() => setBatchOpen(false)} transparent>
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>Batch Add</Text>
                <TouchableOpacity
                  onPress={() => {
                    setBatchOpen(false);
                    setBatchStep('paste');
                    setBatchItems([]);
                    setBatchText('');
                  }}
                  style={styles.closeButton}
                >
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.settingsContainer} keyboardShouldPersistTaps="handled">
                {batchStep === 'paste' ? (
                  <>
                    <Text style={styles.settingsLabel}>Paste decklist or CSV</Text>
                    <Text style={{ color: colors.muted, marginBottom: 8, fontSize: 12 }}>
                      Examples:
                      {'\n'}• <Text style={{ fontFamily: Platform.select({ ios: 'Courier', android: 'monospace' }) }}>3 Lightning Bolt</Text>
                      {'\n'}• <Text style={{ fontFamily: Platform.select({ ios: 'Courier', android: 'monospace' }) }}>Ragavan, 2</Text>
                      {'\n'}• <Text style={{ fontFamily: Platform.select({ ios: 'Courier', android: 'monospace' }) }}>2 Ragavan (mh2 #138)</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, { minHeight: 220, textAlignVertical: 'top' }]}
                      value={batchText}
                      onChangeText={setBatchText}
                      multiline
                      placeholder="One entry per line…"
                      placeholderTextColor={colors.muted}
                    />
                    <TouchableOpacity
                      style={[styles.primaryButton, { marginTop: 8, opacity: batchParsing ? 0.7 : 1 }]}
                      onPress={startBatchParse}
                      disabled={batchParsing}
                    >
                      <Text style={styles.primaryButtonText}>{batchParsing ? 'Parsing…' : 'Review Matches'}</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={styles.settingsLabel}>Review & choose printings</Text>
                    {batchItems.length === 0 ? (
                      <Text style={styles.placeholderText}>Nothing to review.</Text>
                    ) : (
                      <FlatList
                        data={batchItems}
                        keyExtractor={(it) => it.key}
                        renderItem={({ item }) =>
                          item.error ? (
                            <View style={styles.collectionItem}>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.collectionName, { color: '#f87171' }]}>
                                  Not found: {item.name}
                                </Text>
                                <Text style={styles.collectionDetail}>
                                  {item.set ? `${item.set.toUpperCase()} #${item.collector_number || '—'}` : 'No printing hint'}
                                </Text>
                                <Text style={styles.collectionDetail}>Qty: {item.qty}</Text>
                              </View>
                            </View>
                          ) : (
                            <View style={styles.collectionItem}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.collectionName}>{item.name}</Text>
                                <Text style={styles.collectionDetail}>
                                  {item.set_name} • Qty: {item.qty}
                                </Text>
                                <View style={styles.badgeRow}>
                                  <View style={styles.badge}>
                                    <Text style={styles.badgeText}>
                                      {(item.set || '').toUpperCase()} #{item.collector_number || '—'}
                                    </Text>
                                  </View>
                                  {item.finish ? (
                                    <View style={[styles.badge, styles.badgeAccent]}>
                                      <Text style={styles.badgeText}>Finish: {friendlyFinish(item.finish)}</Text>
                                    </View>
                                  ) : null}
                                  <View style={styles.badge}>
                                    <Text style={styles.badgeText}>{fmtUSD(item.price)}</Text>
                                  </View>
                                </View>
                              </View>

                              <View style={{ alignItems: 'flex-end' }}>
                                <TouchableOpacity
                                  style={styles.watchEditBtn}
                                  onPress={() => openPrintingPicker(item, 'batch')}
                                >
                                  <Text style={styles.watchEditText}>Printing</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )
                        }
                      />
                    )}

                    <TouchableOpacity style={[styles.primaryButton, { marginTop: 8 }]} onPress={commitBatchToCollection}>
                      <Text style={styles.primaryButtonText}>Add All to Collection</Text>
                    </TouchableOpacity>
                  </>
                )}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Tag Editor Modal */}
        <Modal visible={tagEditorOpen} animationType="slide" onRequestClose={() => setTagEditorOpen(false)} transparent>
          <View style={styles.modalOverlay}>
            <SafeAreaView style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>Edit Tags</Text>
                <TouchableOpacity onPress={() => setTagEditorOpen(false)} style={styles.closeButton}>
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.settingsContainer}>
                <Text style={styles.settingsLabel}>
                  {tagEditorItem ? `Tags for ${tagEditorItem.name}` : 'Tags'}
                </Text>
                <Text style={{ color: colors.muted, marginBottom: 8, fontSize: 12 }}>
                  Separate with commas, e.g., <Text style={{ fontFamily: Platform.select({ ios: 'Courier', android: 'monospace' }) }}>Modern, Staples</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={tagEditorText}
                  onChangeText={setTagEditorText}
                  placeholder="e.g., Modern, Trade Binder"
                  placeholderTextColor={colors.muted}
                />
                <TouchableOpacity style={styles.primaryButton} onPress={saveTagsForItem}>
                  <Text style={styles.primaryButtonText}>Save Tags</Text>
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Confirm Clear All Data */}
        <Modal
          visible={confirmClearOpen}
          animationType="fade"
          onRequestClose={() => setConfirmClearOpen(false)}
          transparent
        >
          <View style={styles.modalOverlay}>
            <SafeAreaView style={[styles.modalCard, { paddingBottom: 20 }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.settingsTitle}>Confirm Reset</Text>
                <TouchableOpacity onPress={() => setConfirmClearOpen(false)} style={styles.closeButton}>
                  <Text style={styles.closeButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.settingsContainer}>
                <Text style={styles.warningText}>This action cannot be undone.</Text>
                <Text style={styles.settingsValue}>
                  All saved data for CardIQ on this device will be deleted.
                </Text>

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                  <TouchableOpacity
                    onPress={() => setConfirmClearOpen(false)}
                    style={[styles.secondaryButton, { flex: 1 }]}
                  >
                    <Text style={styles.secondaryButtonText}>Keep Data</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={clearAllData}
                    style={[styles.closeButton, { backgroundColor: '#ef4444', flex: 1 }]}
                  >
                    <Text style={styles.closeButtonText}>Delete Everything</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

/* ===== Typography-forward styles (readable in dark mode) ===== */
const styles = StyleSheet.create({
  /* Layout */
  container: { flex: 1, backgroundColor: colors.bg },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  brandDot: { color: colors.accent, marginRight: 8, fontSize: 16, transform: [{ translateY: -1 }] },
  brand: { color: colors.text, fontSize: 22, fontWeight: '900', letterSpacing: 0.3 },

  /* Tabs */
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  tabButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.soft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activeTab: { backgroundColor: colors.accentBg, borderColor: colors.accentBorder },
  tabButtonText: { color: colors.subtext, fontWeight: '700', fontSize: 13, letterSpacing: 0.2 },
  activeTabText: { color: colors.text },
  
  /* Market */
marketRow: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  paddingVertical: 10,
  borderBottomColor: colors.border,
  borderBottomWidth: StyleSheet.hairlineWidth,
},
marketThumb: {
  width: 42,
  height: 30,
  borderRadius: 4,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: '#0b0b0b',
},
marketName: { color: colors.text, fontWeight: '900' },
marketMeta: { color: colors.muted, fontSize: 12 },
marketRight: { color: colors.text, fontWeight: '900', width: 80, textAlign: 'right' },
marketSetRow: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  paddingVertical: 10,
  borderBottomColor: colors.border,
  borderBottomWidth: StyleSheet.hairlineWidth,
},


  /* Common screen content */
  screenContent: { alignItems: 'center', padding: 16, paddingBottom: 120 },
  title: { fontSize: 20, fontWeight: '900', marginBottom: 12, textAlign: 'center', color: colors.text, letterSpacing: 0.2 },
  orText: { marginVertical: 10, textAlign: 'center', color: colors.subtext },

  /* Inputs & Buttons */
  input: {
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.text,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
    width: '100%',
    fontSize: 14,
  },
  helperText: { color: colors.muted, marginTop: 6, fontSize: 12, lineHeight: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  primaryButton: {
    backgroundColor: colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  // WHITE text for stronger contrast on orange
  primaryButtonText: { color: '#ffffff', fontWeight: '900', letterSpacing: 0.3 },

  secondaryButton: {
    backgroundColor: colors.soft,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  secondaryButtonText: { color: colors.text, fontWeight: '800', letterSpacing: 0.2 },

  /* Suggestions */
  suggestionBox: {
    maxHeight: 160,
    width: '100%',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 10,
    overflow: 'hidden',
  },
  suggestionItem: { padding: 12, borderBottomColor: colors.border, borderBottomWidth: 1 },

  /* Images/Results */
  image: {
    width: 300,
    height: 300,
    marginTop: 20,
    resizeMode: 'contain',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: '#0b0b0b',
  },
  resultBox: {
    marginTop: 20,
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: 10,
    width: '100%',
    borderColor: colors.border,
    borderWidth: 1,
  },
  resultTitle: { fontSize: 16, fontWeight: '900', color: colors.text },
  resultImage: {
    width: 280,
    height: 200,
    resizeMode: 'contain',
    borderRadius: 10,
    borderColor: colors.border,
    borderWidth: 1,
    marginTop: 8,
  },

  /* Collection */
  collectionContainer: { padding: 16, paddingBottom: 120 },
  summaryBox: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryText: { fontSize: 14, marginBottom: 4, color: colors.subtext },
  emptyText: { textAlign: 'center', color: colors.subtext },
  collectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    padding: 12,
    marginBottom: 8,
    borderRadius: 12,
    borderColor: colors.border,
    borderWidth: 1,
  },
  collectionName: { fontSize: 16, fontWeight: '900', color: colors.text },
  collectionDetail: { fontSize: 14, color: colors.subtext },
  removeButton: {
    backgroundColor: colors.accentBg,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 8,
    borderColor: colors.accentBorder,
    borderWidth: 1,
  },

  /* Watchlist styles */
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 8,
    marginTop: 8,
  },
  watchName: { color: colors.text, fontWeight: '900' },
  watchMeta: { color: colors.subtext, fontSize: 12 },
  watchTargets: { color: colors.muted, fontSize: 12, marginTop: 2 },
  watchEditBtn: {
    backgroundColor: colors.soft,
    borderColor: colors.border,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  watchEditText: { color: colors.text, fontWeight: '800' },
  watchStarBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 8,
    alignItems: 'center',
  },
  watchStarBtnActive: { borderColor: colors.accentBorder, backgroundColor: colors.accentBg },
  watchStarText: { color: colors.subtext, fontSize: 16 },
  watchStarTextActive: { color: colors.text },

  /* Movers */
  moverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  moverName: { color: colors.text, fontWeight: '900' },
  moverMeta: { color: colors.muted, fontSize: 12 },
  moverPct: { width: 70, textAlign: 'right', fontWeight: '900' },

  /* Printing picker */
  printRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  printName: { color: colors.text, fontWeight: '800' },
  printMeta: { color: colors.muted, fontSize: 12 },
  printFinishes: { color: colors.subtext, fontSize: 12, marginTop: 2 },
  printPrice: { color: colors.text, fontWeight: '900' },
  printChoose: { color: colors.muted, fontSize: 12 },

  /* Badges */
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  badge: {
    backgroundColor: colors.soft,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  badgeAccent: {
    backgroundColor: colors.accentBg,
    borderColor: colors.accentBorder,
  },
  badgeText: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: '800',
  },

  /* Filter panel & tags */
  filterPanel: {
    alignSelf: 'stretch',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  filterLabel: { color: colors.muted, fontSize: 12, marginTop: 6, marginBottom: 4 },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.soft,
  },
  filterPillActive: { borderColor: colors.accentBorder, backgroundColor: colors.accentBg },
  filterPillText: { color: colors.subtext, fontWeight: '800', fontSize: 12 },
  filterPillTextActive: { color: colors.text },
  tagChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.soft,
  },
  tagChipActive: { backgroundColor: colors.accentBg, borderColor: colors.accentBorder },
  tagChipText: { color: colors.subtext, fontWeight: '800', fontSize: 12 },
  tagChipTextActive: { color: colors.text },
  savedViewRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 6 },

  /* Tag badge in rows */
  tagBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#14171a',
  },
  tagBadgeText: { color: colors.subtext, fontSize: 11, fontWeight: '800' },

  /* Floating gear */
  sideButton: {
    position: 'absolute',
    right: 12,
    bottom: 24,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accentBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accentBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  sideButtonText: { fontSize: 20, color: colors.text },

  /* Modals */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      android: { elevation: 8 },
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  settingsTitle: { fontSize: 20, fontWeight: '900', color: colors.text, letterSpacing: 0.2 },
  closeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.accent,
  },
  closeButtonText: { color: '#ffffff', fontWeight: '900' },

  settingsContainer: { alignItems: 'stretch', justifyContent: 'flex-start', width: '100%', padding: 20, paddingBottom: 40 },
  settingsItem: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },

  // Explicit label/value styles so they render light in dark mode
  settingsLabel: { color: colors.text, fontSize: 14, fontWeight: '900', letterSpacing: 0.2 },
  settingsValue: { color: colors.subtext, fontSize: 14 },

  /* Preferred finish pills */
  finishPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.soft,
  },
  finishPillActive: { borderColor: colors.accentBorder, backgroundColor: colors.accentBg },
  finishPillText: { color: colors.subtext, fontWeight: '800', fontSize: 12 },
  finishPillTextActive: { color: colors.text },

  /* Dashboard */
  dashboardCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'stretch',
  },
  dashboardCardHeader: { marginBottom: 8 },
  dashboardCardTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  dashboardCardSubtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
  dashboardCardBody: { marginTop: 4 },
  dashboardMetric: { fontSize: 28, fontWeight: '900', color: colors.text, letterSpacing: 0.2 },
  dashboardChange: { fontSize: 14, color: colors.accent, marginTop: 2 },
  placeholderText: { color: colors.subtext, fontSize: 14, fontStyle: 'italic' },

  /* Notifications */
  notificationItem: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'stretch',
  },
  notificationTitle: { color: colors.text, fontSize: 15, fontWeight: '900', marginBottom: 2 },
  notificationMessage: { color: colors.subtext, fontSize: 14 },
  notificationTime: { color: colors.muted, fontSize: 12, marginTop: 4 },

  /* Coach */
  templateRow: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  templateBtn: {
    backgroundColor: colors.soft,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  templateBtnText: { color: colors.subtext, fontWeight: '800', fontSize: 12 },
  chatContainer: {
    alignSelf: 'stretch',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 200,
  },
  chatBubble: { borderRadius: 10, padding: 10, marginBottom: 8, maxWidth: '92%' },
  chatUser: { backgroundColor: colors.accentBg, borderWidth: 1, borderColor: colors.accentBorder, alignSelf: 'flex-end' },
  chatBot: { backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' },
  chatText: { color: colors.text },
  chatTime: { color: colors.muted, fontSize: 10, marginTop: 4, textAlign: 'right' },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },

  /* Danger Zone styles */
  dangerTitle: { color: '#ef4444', fontWeight: '900', marginBottom: 6 },
  dangerNote: { color: '#cbd5e1', fontSize: 13 },
  warningText: { color: '#f87171', fontWeight: '900', marginBottom: 8 },

  /* Badges for rows */
  tagBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#14171a',
  },
  tagBadgeText: { color: colors.subtext, fontSize: 11, fontWeight: '800' },
});
