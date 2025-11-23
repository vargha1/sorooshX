"use client";

import { useEffect, useRef, useState } from "react";

// listens to a combined stream for multiple symbols by subscribing per-symbol trade streams via a single socket
import {
  openWebSocketWithRateLimit,
  attachRateLimitedMessage,
} from "../lib/wsLimiter";

export default function useMarketPrices(symbols: string[]) {
  const [prices, setPrices] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!symbols || symbols.length === 0) return;
    const sockets: WebSocket[] = [];
    const uniq = Array.from(new Set(symbols.map((s) => s.toLowerCase())));

    // open sockets sequentially using the rate-limited opener
    (async () => {
      for (const s of uniq) {
        try {
          const w = await openWebSocketWithRateLimit(
            `wss://stream.binance.com:9443/ws/${s}@trade`
          );
          const detach = attachRateLimitedMessage(
            w,
            (ev) => {
              try {
                const d = JSON.parse((ev as MessageEvent).data);
                const price = parseFloat(d.p);
                setPrices((cur) => ({ ...cur, [s.toUpperCase()]: price }));
              } catch (e) {
                // ignore
              }
            },
            1000
          );
          (w as any).__detach = detach;
          sockets.push(w);
        } catch (e) {
          // ignore per-socket failures
        }
      }
    })();

    return () => {
      sockets.forEach((s) => {
        try {
          const det = (s as any).__detach;
          if (typeof det === "function") det();
        } catch (e) {}
        try {
          s.close();
        } catch (e) {}
      });
    };
  }, [JSON.stringify(symbols || [])]);

  return prices;
}
