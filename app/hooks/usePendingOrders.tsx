"use client";

import { useEffect, useState } from "react";
import type { PendingOrder } from "../lib/pendingOrders";
import { loadPendingOrders, savePendingOrders } from "../lib/pendingOrders";

export default function usePendingOrders() {
  const [orders, setOrders] = useState<PendingOrder[]>(() =>
    loadPendingOrders()
  );

  useEffect(() => {
    savePendingOrders(orders);
    // also emit storage event fallback for other windows
    try {
      localStorage.setItem("__sorooshx_pending_sync", String(Date.now()));
    } catch (e) {}
  }, [orders]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key) return;
      if (
        e.key === "sorooshx_orders_v1" ||
        e.key === "__sorooshx_pending_sync"
      ) {
        setOrders(loadPendingOrders());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = (o: PendingOrder) => setOrders((s) => [o, ...s]);
  const remove = (id: string) => setOrders((s) => s.filter((x) => x.id !== id));
  const replace = (list: PendingOrder[]) => setOrders(list);

  return { orders, add, remove, replace } as const;
}
