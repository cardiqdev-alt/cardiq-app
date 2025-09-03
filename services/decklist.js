
import { scryfallNamedFuzzy } from "./scryfall";

function parseLine(line) {
  // Supports: "4 Lightning Bolt" or "Lightning Bolt x4" or "1x Island"
  const t = line.trim();
  if (!t) return null;
  const m1 = t.match(/^(\d+)x?\s+(.+)$/i);
  if (m1) return { qty: parseInt(m1[1], 10), name: m1[2].trim() };
  const m2 = t.match(/^(.+?)\s+x(\d+)$/i);
  if (m2) return { qty: parseInt(m2[2], 10), name: m2[1].trim() };
  return { qty: 1, name: t };
}

export async function importDecklist(text, addCard) {
  const lines = text.split(/\r?\n/);
  let added = 0, errors = [];
  for (const raw of lines) {
    const p = parseLine(raw);
    if (!p) continue;
    try {
      const card = await scryfallNamedFuzzy(p.name);
      await addCard(card, p.qty);
      added += p.qty;
    } catch (e) {
      errors.push(p.name);
    }
  }
  return { added, errors };
}
