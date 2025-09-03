export const currency = (n) => {
  const num = typeof n === "string" ? parseFloat(n) : n;
  if (!Number.isFinite(num)) return "—";
  return `$${num.toFixed(2)}`;
};

export const pct = (x) => {
  const num = typeof x === "string" ? parseFloat(x) : x;
  if (!Number.isFinite(num)) return "—";
  return `${(num * 100).toFixed(1)}%`;
};
