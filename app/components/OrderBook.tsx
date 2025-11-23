"use client";

import React from "react";
import useBinance from "../hooks/useBinance";
import { useSymbol } from "../context/SymbolContext";

type RowProps = { price: number; qty: number; color?: string };

const BookRow = React.memo(
  function BookRow({ price, qty, color }: RowProps) {
    return (
      <div className="flex justify-between text-sm">
        <div className={color}>{price.toFixed(2)}</div>
        <div className="text-zinc-600">{qty.toFixed(6)}</div>
      </div>
    );
  },
  (prev: RowProps, next: RowProps) => {
    // Re-render only when qty changes (or price changes, but price won't often change for same key)
    return (
      prev.qty === next.qty &&
      prev.price === next.price &&
      prev.color === next.color
    );
  }
);

export default function OrderBook() {
  const { symbol } = useSymbol();
  const {
    bids,
    asks,
    loadingBook,
    debugBufLen,
    lastUpdateId,
    topBid,
    topAsk,
    updateTick,
    recentTrades,
  } = useBinance(symbol as string);

  // Show only the largest orders by quantity
  const TOP_N = 10;
  const topBids = [...bids].sort((a, b) => b.qty - a.qty).slice(0, TOP_N);
  const topAsks = [...asks].sort((a, b) => b.qty - a.qty).slice(0, TOP_N);

  return (
    <div>
      <div className="text-sm text-zinc-500">Order Book — {symbol}</div>
      <div className="mt-2 text-xs text-zinc-400">
        lastUpdateId: {lastUpdateId ?? "—"} • tick: {updateTick}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {/* <div className="col-span-2 mt-2">
          <div className="text-xs text-zinc-400">Recent trades (live)</div>
          <div className="text-xs text-zinc-600 max-h-24 overflow-auto bg-white p-2 rounded">
            {recentTrades.length === 0 && (
              <div className="text-sm text-zinc-500">No trades yet</div>
            )}
            {recentTrades.slice(0, 20).map((t: any, i: number) => (
              <div
                key={`${t.price}-${t.qty}-${t.time}-${i}`}
                className="flex justify-between text-xs"
              >
                <div>
                  {t.side === "buy" ? "+" : "-"} {t.price.toFixed(2)}
                </div>
                <div className="text-zinc-500">{t.qty.toFixed(6)}</div>
              </div>
            ))}
          </div>
        </div> */}
        <div>
          <div className="text-xs text-zinc-500">Bids</div>
          <div className="space-y-1 mt-1">
            {loadingBook && (
              <div className="text-sm text-zinc-500">Loading book...</div>
            )}
            {!loadingBook && topBids.length === 0 && (
              <div className="text-sm text-zinc-500">No bids</div>
            )}
            {!loadingBook &&
              topBids.map((b: { price: number; qty: number }) => (
                <div key={b.price.toFixed(2)}>
                  <BookRow price={b.price} qty={b.qty} color="text-green-600" />
                </div>
              ))}
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-500">Asks</div>
          <div className="space-y-1 mt-1">
            {loadingBook && (
              <div className="text-sm text-zinc-500">Loading book...</div>
            )}
            {!loadingBook && topAsks.length === 0 && (
              <div className="text-sm text-zinc-500">No asks</div>
            )}
            {!loadingBook &&
              topAsks.map((a: { price: number; qty: number }) => (
                <div key={a.price.toFixed(2)}>
                  <BookRow price={a.price} qty={a.qty} color="text-red-600" />
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
