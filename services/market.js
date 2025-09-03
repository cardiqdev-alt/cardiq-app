/**
 * Lightweight market helpers using Scryfall public API.
 * These do not require keys and keep requests modest for mobile.
 */

const SET_TYPES = new Set(["core","expansion","draft_innovation","commander","masters","premium_deck","duel_deck","funny"]);

export async function getUpcomingSets(limit = 8) {
  const r = await fetch("https://api.scryfall.com/sets");
  if (!r.ok) return [];
  const data = await r.json();
  const today = new Date().toISOString().slice(0,10);
  const items = (data.data || [])
    .filter(s => (s.released_at == null || s.released_at >= today) && SET_TYPES.has(s.set_type))
    .sort((a,b) => (a.released_at || "9999-12-31").localeCompare(b.released_at || "9999-12-31"))
    .slice(0, limit);
  return items.map(s => ({
    id: s.id,
    code: s.code,
    name: s.name,
    released_at: s.released_at,
    card_count: s.card_count,
    icon_svg_uri: s.icon_svg_uri,
  }));
}

export async function getRecentPrints(limit = 24) {
  // Recently released paper cards
  let url = "https://api.scryfall.com/cards/search?q=game:paper&order=released&dir=desc";
  const out = [];
  while (url && out.length < limit) {
    const r = await fetch(url);
    if (!r.ok) break;
    const data = await r.json();
    for (const c of (data.data || [])) {
      const img = c.image_uris?.normal || c.card_faces?.[0]?.image_uris?.normal || null;
      const price = c.prices?.usd || c.prices?.usd_foil || c.prices?.usd_etched || null;
      out.push({
        id: c.id,
        name: c.name,
        set: c.set,
        set_name: c.set_name,
        collector_number: c.collector_number,
        image: img,
        price: price ? parseFloat(price) : null,
      });
      if (out.length >= limit) break;
    }
    url = (data.has_more && data.next_page) ? data.next_page : null;
  }
  return out;
}
