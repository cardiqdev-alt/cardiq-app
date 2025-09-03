export async function scryfallNamedFuzzy(name) {
  const res = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error("Scryfall named lookup failed");
  return await res.json();
}

export async function scryfallSearchAutocomplete(query) {
  const res = await fetch(`https://api.scryfall.com/cards/autocomplete?q=${encodeURIComponent(query)}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data?.data || [];
}

export async function scryfallGetCardById(id) {
  const r = await fetch(`https://api.scryfall.com/cards/${id}`);
  if (!r.ok) throw new Error("Scryfall ID lookup failed");
  return await r.json();
}
