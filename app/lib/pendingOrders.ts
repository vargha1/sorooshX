export type PendingOrder = {
  id: string;
  symbol: string;
  side: "long" | "short";
  sizeMode: "amount" | "total";
  sizeValue: number;
  limitPrice: number;
  leverage: number;
  marginMode: "cross" | "isolated";
  createdAt: number;
};

const ORDERS_KEY = "sorooshx_orders_v1";

export function loadPendingOrders(): PendingOrder[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PendingOrder[];
  } catch (e) {
    return [];
  }
}

export function savePendingOrders(list: PendingOrder[]) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(list));
  } catch (e) {}
}
