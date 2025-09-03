export const FINISHES = ['nonfoil', 'foil', 'etched'];

export function pickDefaultFinish(card, preferred = 'auto') {
  const finishes = card?.finishes || [];
  if (!finishes.length) return 'nonfoil';
  if (preferred && preferred !== 'auto' && finishes.includes(preferred)) return preferred;
  for (const f of FINISHES) if (finishes.includes(f)) return f;
  return finishes[0];
}
