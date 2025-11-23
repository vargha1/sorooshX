"use client";

import { useEffect, useState } from "react";
import {
  Trade,
  loadTrades,
  saveTrades,
  openTrade as openTradeLib,
  closeTrade as closeTradeLib,
  loadBalance,
  saveBalance,
  adjustBalance,
  updateTrade as updateTradeLib,
} from "../lib/trades";

export default function useTrades() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [balance, setBalance] = useState<number>(() => {
    try {
      return loadBalance();
    } catch {
      return 1000;
    }
  });

  useEffect(() => {
    setTrades(loadTrades());
  }, []);

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (!e.key) return;
      if (e.key === "sorooshx_trades_v1") setTrades(loadTrades());
      if (e.key === "sorooshx_balance_v1") setBalance(loadBalance());
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const openTrade = (
    t: Omit<Trade, "id" | "openedAt" | "closedAt" | "exitPrice">
  ) => {
    const newTrade = openTradeLib(t);
    const updated = [...loadTrades()];
    setTrades(updated);
    return newTrade;
  };

  const closeTrade = (id: string, exitPrice: number) => {
    const closed = closeTradeLib(id, exitPrice);
    setTrades(loadTrades());
    setBalance(loadBalance());
    return closed;
  };

  const updateTrade = (id: string, fields: Partial<Trade>) => {
    const t = updateTradeLib(id, fields);
    setTrades(loadTrades());
    return t;
  };

  const reload = () => setTrades(loadTrades());

  const deposit = (amount: number) => {
    const nb = adjustBalance(amount);
    setBalance(nb);
    return nb;
  };

  return {
    trades,
    openTrade,
    closeTrade,
    reload,
    balance,
    deposit,
    updateTrade,
  } as const;
}
