"use client";

import { useEffect, useRef, useState } from "react";

export default function usePrices(symbols: string[]) {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!symbols || symbols.length === 0) return;

    let cancelled = false;

    const fetchPrices = async () => {
      try {
        const uniq = Array.from(new Set(symbols.map((s) => s.toUpperCase())));
        const entries = await Promise.all(
          uniq.map(async (sym) => {
            try {
              const resp = await fetch(
                `https://api.binance.com/api/v3/ticker/price?symbol=${sym}`
              );
              const data = await resp.json();
              return [sym, parseFloat(data.price || data.price || "0")] as [
                string,
                number
              ];
            } catch (e) {
              return [sym, 0] as [string, number];
            }
          })
        );
        if (cancelled || !mounted.current) return;
        const map: Record<string, number> = {};
        for (const [k, v] of entries) map[k] = v;
        setPrices(map);
      } catch (e) {
        // ignore
      }
    };

    fetchPrices();
    const id = setInterval(fetchPrices, 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [JSON.stringify(symbols || [])]);

  return prices;
}
