export type Side = "long" | "short";
export type MarginMode = "cross" | "isolated";

export type Trade = {
  id: string;
  symbol: string;
  side: Side;
  size: number; // contract size or base amount
  entryPrice: number;
  leverage: number;
  marginMode: MarginMode;
  openedAt: number;
  closedAt?: number;
  exitPrice?: number;
  tp?: number | null;
  sl?: number | null;
};

const STORAGE_KEY = "sorooshx_trades_v1";
const BALANCE_KEY = "sorooshx_balance_v1";

export function loadBalance(): number {
  try {
    if (typeof window === "undefined" || !window.localStorage) return 1000;
    const raw = localStorage.getItem(BALANCE_KEY);
    if (!raw) return 1000; // default starting balance
    return parseFloat(raw);
  } catch (e) {
    console.warn("failed to load balance", e);
    return 1000;
  }
}

export function saveBalance(balance: number) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    localStorage.setItem(BALANCE_KEY, String(balance));
  } catch (e) {
    console.warn("failed to save balance", e);
  }
}

export function adjustBalance(delta: number) {
  const b = loadBalance();
  const nb = b + delta;
  saveBalance(nb);
  return nb;
}

export function loadTrades(): Trade[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Trade[];
    return parsed;
  } catch (e) {
    console.warn("failed to load trades", e);
    return [];
  }
}

export function saveTrades(trades: Trade[]) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
  } catch (e) {
    console.warn("failed to save trades", e);
  }
}

export function openTrade(
  partial: Omit<Trade, "id" | "openedAt" | "closedAt" | "exitPrice">
): Trade {
  const t: Trade = {
    ...partial,
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    openedAt: Date.now(),
  } as Trade;
  const trades = loadTrades();
  trades.push(t);
  saveTrades(trades);
  return t;
}

export function closeTrade(id: string, exitPrice: number): Trade | null {
  const trades = loadTrades();
  const idx = trades.findIndex((t) => t.id === id && !t.closedAt);
  if (idx === -1) return null;
  trades[idx].closedAt = Date.now();
  trades[idx].exitPrice = exitPrice;
  // calculate realized PnL and adjust balance
  try {
    const t = trades[idx];
    const sign = t.side === "long" ? 1 : -1;
    const realized = (exitPrice - t.entryPrice) * t.size * sign * t.leverage;
    adjustBalance(realized);
  } catch (e) {
    console.warn("failed to adjust balance on close", e);
  }
  saveTrades(trades);
  return trades[idx];
}

export function updateTrade(id: string, fields: Partial<Trade>): Trade | null {
  const trades = loadTrades();
  const idx = trades.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  trades[idx] = { ...trades[idx], ...fields };
  saveTrades(trades);
  return trades[idx];
}
