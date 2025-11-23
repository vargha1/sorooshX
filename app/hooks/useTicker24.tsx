"use client";

import { useEffect, useState } from "react";

export default function useTicker24(symbol: string) {
  const [data, setData] = useState<{
    price?: number;
    priceChangePercent?: number;
    lowPrice?: number;
    volume?: number; // base asset volume
    quoteVolume?: number; // quote asset volume (USDT)
    volumeBTC?: number | null;
  }>({});

  useEffect(() => {
    if (!symbol) return;
    let mounted = true;

    const fetch24 = async () => {
      try {
        const s = symbol.toUpperCase();
        const resp = await fetch(
          `https://api.binance.com/api/v3/ticker/24hr?symbol=${s}`
        );
        if (!mounted) return;
        const json = await resp.json();
        const price = parseFloat(
          json.lastPrice ||
            json.price ||
            json.closePrice ||
            json.weightedAvgPrice ||
            0
        );
        const change = parseFloat(json.priceChangePercent || 0);
        const low = parseFloat(json.lowPrice || 0);
        const vol = parseFloat(json.volume || 0);
        const qvol = parseFloat(json.quoteVolume || 0);

        let volumeBTC: number | null = null;
        // if base asset is BTC, volume in BTC is vol
        const base = s.replace(/USDT$/i, "");
        if (base === "BTC") {
          volumeBTC = vol;
        } else {
          // try to fetch BASEBTC price to convert
          try {
            const pair = `${base}BTC`;
            const r2 = await fetch(
              `https://api.binance.com/api/v3/ticker/price?symbol=${pair}`
            );
            if (r2.ok) {
              const p2 = await r2.json();
              const priceInBTC = parseFloat(p2.price || 0);
              if (priceInBTC > 0) volumeBTC = vol * priceInBTC;
            }
          } catch (e) {
            volumeBTC = null;
          }
        }

        setData({
          price,
          priceChangePercent: change,
          lowPrice: low,
          volume: vol,
          quoteVolume: qvol,
          volumeBTC,
        });
      } catch (e) {
        // ignore errors
      }
    };

    fetch24();
    const id = setInterval(fetch24, 5000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [symbol]);

  return data;
}
