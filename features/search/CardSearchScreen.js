// features/search/CardSearchScreen.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const colors = {
  bg: '#0B0F1A',
  panel: '#11162A',
  border: '#1A2140',
  text: '#E6E8EF',
  subtext: '#9AA4BF',
  accent: '#6C8CFF',
};

const K = {
  CATALOG: '@CardIQ/cards_catalog',
  COLLECTION: '@CardIQ/collection_items',
};

function Panel({ title, right, children, style }) {
  return (
    <View style={[{
      backgroundColor: colors.panel,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      padding: 12,
      marginBottom: 16,
    }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{title}</Text>
        {right || null}
      </View>
      {children}
    </View>
  );
}

// quick fuzzy contains
function includesCI(hay, needle) {
  if (!needle) return true;
  return String(hay || '').toLowerCase().includes(String(needle).toLowerCase());
}

export default function CardSearchScreen() {
  const [mode, setMode] = useState('search'); // 'search' | 'collection'
  const [q, setQ] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [collection, setCollection] = useState([]);
  const [groupBy, setGroupBy] = useState('set'); // 'set' | 'finish'

  // Load catalog + collection from storage
  const loadData = useCallback(async () => {
    try {
      const [rawCat, rawCol] = await Promise.all([
        AsyncStorage.getItem(K.CATALOG),
        AsyncStorage.getItem(K.COLLECTION),
      ]);
      setCatalog(rawCat ? JSON.parse(rawCat) : []);
      setCollection(rawCol ? JSON.parse(rawCol) : []);
    } catch (e) {
      // simple swallow — FriendlyErrorBoundary at App level will catch render-time issues
      console.log('CardSearchScreen load error:', e);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --- SEARCH (placeholder demo)
  const demoSearchResults = useMemo(() => {
    // Show nice-looking placeholders that filter by q
    const demo = [
      { id: 'd_ragavan', name: 'Ragavan, Nimble Pilferer', set_name: 'MH2', finish: 'Foil' },
      { id: 'd_solitude', name: 'Solitude', set_name: 'MH2', finish: 'Non-Foil' },
      { id: 'd_fable', name: 'Fable of the Mirror-Breaker', set_name: 'NEO', finish: 'Non-Foil' },
      { id: 'd_ring', name: 'The One Ring', set_name: 'LTR', finish: 'Non-Foil' },
      { id: 'd_sheoldred', name: 'Sheoldred, the Apocalypse', set_name: 'DMU', finish: 'Non-Foil' },
    ];
    return demo.filter(it =>
      includesCI(it.name, q) || includesCI(it.set_name, q) || includesCI(it.finish, q)
    );
  }, [q]);

  // --- COLLECTION view with simple grouping
  const collectionJoined = useMemo(() => {
    const byId = new Map(catalog.map(c => [c.id, c]));
    return collection.map(it => {
      const c = byId.get(it.card_id);
      return {
        card_id: it.card_id,
        quantity: it.quantity,
        name: c?.name ?? it.name ?? 'Unknown',
        set_name: c?.set_name ?? it.set_name ?? '',
        finish: c?.finish ?? it.finish ?? it.chosen_finish ?? '',
      };
    });
  }, [catalog, collection]);

  const collectionFiltered = useMemo(() => {
    return collectionJoined.filter(it =>
      includesCI(it.name, q) || includesCI(it.set_name, q) || includesCI(it.finish, q)
    );
  }, [collectionJoined, q]);

  const grouped = useMemo(() => {
    const map = new Map();
    const keyer = (it) => (groupBy === 'set' ? it.set_name || '—' : it.finish || '—');
    for (const it of collectionFiltered) {
      const k = keyer(it);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(it);
    }
    // sort groups alphabetically; within, sort by name
    const groups = Array.from(map.entries()).map(([key, items]) => ({
      key,
      items: items.sort((a, b) => a.name.localeCompare(b.name)),
    }));
    groups.sort((a, b) => a.key.localeCompare(b.key));
    return groups;
  }, [collectionFiltered, groupBy]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Segments: Search | My Collection */}
      <View style={{
        flexDirection: 'row',
        margin: 16,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 12,
        overflow: 'hidden',
      }}>
        {[
          { key: 'search', label: 'Search' },
          { key: 'collection', label: 'My Collection' },
        ].map(seg => {
          const active = mode === seg.key;
          return (
            <Pressable
              key={seg.key}
              onPress={() => setMode(seg.key)}
              style={{
                flex: 1,
                paddingVertical: 10,
                alignItems: 'center',
                backgroundColor: active ? '#111B36' : 'transparent',
              }}
            >
              <Text style={{ color: active ? colors.text : colors.subtext, fontWeight: active ? '800' : '600' }}>
                {seg.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Search bar (used for both modes) */}
      <View style={{ marginHorizontal: 16, marginBottom: 8 }}>
        <View style={{
          backgroundColor: '#0F1528',
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}>
          <TextInput
            placeholder={mode === 'search' ? 'Search cards…' : 'Filter my collection…'}
            placeholderTextColor={colors.subtext}
            value={q}
            onChangeText={setQ}
            style={{ color: colors.text, fontSize: 16 }}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8 }}>
        {mode === 'search' ? (
          <Panel title="Results">
            {demoSearchResults.length === 0 ? (
              <Text style={{ color: colors.subtext }}>Type to find cards (demo list).</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {demoSearchResults.map((it) => (
                  <View key={it.id} style={{
                    padding: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    backgroundColor: '#0F1528',
                  }}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{it.name}</Text>
                    <Text style={{ color: colors.subtext, marginTop: 2 }}>{it.set_name} • {it.finish}</Text>

                    {/* Placeholder actions (wire later) */}
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <Pressable style={{ paddingVertical: 6, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10 }}>
                        <Text style={{ color: colors.text }}>Add</Text>
                      </Pressable>
                      <Pressable style={{ paddingVertical: 6, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10 }}>
                        <Text style={{ color: colors.text }}>Watch</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Panel>
        ) : (
          <>
            <Panel
              title="My Collection"
              right={
                <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' }}>
                  {['set', 'finish'].map((k) => {
                    const active = groupBy === k;
                    return (
                      <Pressable
                        key={k}
                        onPress={() => setGroupBy(k)}
                        style={{ paddingVertical: 6, paddingHorizontal: 10, backgroundColor: active ? '#111B36' : 'transparent' }}
                      >
                        <Text style={{ color: active ? colors.text : colors.subtext, fontWeight: active ? '800' : '600' }}>
                          {k === 'set' ? 'By Set' : 'By Finish'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              }
            >
              {collectionFiltered.length === 0 ? (
                <Text style={{ color: colors.subtext }}>
                  No cards match your filter. Try clearing the search box.
                </Text>
              ) : (
                <View style={{ gap: 16 }}>
                  {grouped.map((grp) => (
                    <View key={grp.key}>
                      <Text style={{ color: colors.text, fontWeight: '800', marginBottom: 8 }}>
                        {grp.key || '—'}
                      </Text>
                      <View style={{ gap: 8 }}>
                        {grp.items.map((it) => (
                          <View key={it.card_id} style={{
                            padding: 10,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: 12,
                            backgroundColor: '#0F1528',
                          }}>
                            <Text style={{ color: colors.text, fontWeight: '600' }}>{it.name}</Text>
                            <Text style={{ color: colors.subtext, marginTop: 2 }}>
                              {it.set_name} • {it.finish} • x{it.quantity}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Panel>
          </>
        )}
      </ScrollView>
    </View>
  );
}
