export const TOP_PAIRS = [
  "BTCUSDT",
  "ETHUSDT",
  "BNBUSDT",
  "SOLUSDT",
  "ADAUSDT",
  "XRPUSDT",
  "DOTUSDT",
  "DOGEUSDT",
  "LTCUSDT",
];

export function searchPairs(query: string, allPairs: string[]) {
  const q = query.trim().toUpperCase();
  if (!q) return allPairs.slice(0, 200);
  return allPairs.filter((p) => p.includes(q));
}
