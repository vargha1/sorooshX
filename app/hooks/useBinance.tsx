"use client";

import { useEffect, useRef, useState } from "react";

type DepthEntry = { price: number; qty: number };
type DepthWsEvent = {
  U?: number;
  u?: number;
  b?: [string, string][];
  a?: [string, string][];
  lastUpdateId?: number;
};

function toEntries(arr: [string, string][] | undefined) {
  return (arr || []).map((it) => ({
    price: parseFloat(it[0]),
    qty: parseFloat(it[1]),
  }));
}

export default function useBinance(symbol: string) {
  const [bids, setBids] = useState<DepthEntry[]>([]);
  const [asks, setAsks] = useState<DepthEntry[]>([]);
  const [loadingBook, setLoadingBook] = useState(true);
  const [lastUpdateId, setLastUpdateId] = useState<number | null>(null);
  const lastUpdateIdRef = useRef<number | null>(null);
  const [debugBufLen, setDebugBufLen] = useState<number>(0);
  const [updateTick, setUpdateTick] = useState<number>(0);
  const [lastTrade, setLastTrade] = useState<{
    price: number;
    qty: number;
    time: number;
    side: "buy" | "sell";
  } | null>(null);
  const [recentTrades, setRecentTrades] = useState<
    Array<{ price: number; qty: number; time: number; side: "buy" | "sell" }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const tradeWsRef = useRef<WebSocket | null>(null);
  const bufferRef = useRef<DepthWsEvent[]>([]);
  const inFlightSnapshotRef = useRef<boolean>(false);
  const lastRefetchAtRef = useRef<number | null>(null);

  // Apply incoming updates to a sorted top-20 book
  const applyUpdates = (
    cur: DepthEntry[],
    updates: DepthEntry[],
    desc: boolean
  ) => {
    const map = new Map<number, number>(cur.map((x) => [x.price, x.qty]));
    updates.forEach((u) => {
      if (!u) return;
      if (u.qty === 0) map.delete(u.price);
      else map.set(u.price, u.qty);
    });
    const out = Array.from(map.entries()).map(([price, qty]) => ({
      price,
      qty,
    }));
    out.sort((a, b) => (desc ? b.price - a.price : a.price - b.price));
    return out.slice(0, 50);
  };

  const arraysEqual = (a: DepthEntry[], b: DepthEntry[]) => {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i].price !== b[i].price) return false;
      if (a[i].qty !== b[i].qty) return false;
    }
    return true;
  };

  useEffect(() => {
    if (!symbol) return;
    const s = symbol.toUpperCase();
    const sl = symbol.toLowerCase();
    let mounted = true;

    const fetchSnapshot = async (opts?: { silent?: boolean }) => {
      const silent = !!opts?.silent;
      // avoid overlapping snapshot fetches
      if (inFlightSnapshotRef.current) return;
      inFlightSnapshotRef.current = true;
      console.debug("useBinance: fetchSnapshot start", s, { silent });
      if (!silent) {
        console.debug("useBinance: setLoadingBook true", s);
        setLoadingBook(true);
      }
      try {
        const resp = await fetch(
          `https://api.binance.com/api/v3/depth?symbol=${s}&limit=100`
        );
        const data = await resp.json();
        if (!mounted) {
          console.debug("useBinance: fetchSnapshot aborted - unmounted", s);
          return;
        }
        const snapshotBids = toEntries(data.bids).slice(0, 6);
        const snapshotAsks = toEntries(data.asks).slice(0, 6);
        setBids(snapshotBids);
        setAsks(snapshotAsks);
        setLastUpdateId(data.lastUpdateId || null);
        lastUpdateIdRef.current = data.lastUpdateId ?? null;
        // flush buffer in order
        const buf = bufferRef.current.splice(0);
        setDebugBufLen(bufferRef.current.length);
        for (const ev of buf) {
          // Binance sometimes provides lastUpdateId or U/u depending on stream type.
          // Normalize: prefer `u` (final update id), fall back to `lastUpdateId` or `U`.
          const U = ev.U ?? ev.lastUpdateId ?? null;
          const u = ev.u ?? ev.lastUpdateId ?? null;
          const curLast = lastUpdateIdRef.current;
          // If this buffered event is already applied, skip
          if (u != null && curLast != null && u <= curLast) continue;
          // If there's a gap (we missed updates), clear buffer and schedule a silent refetch
          if (U != null && curLast != null && U > curLast + 1) {
            const now = Date.now();
            const last = lastRefetchAtRef.current ?? 0;
            const COOLDOWN = 3000;
            console.warn("useBinance: detected gap", s, {
              U,
              curLast,
              last,
            });
            bufferRef.current = [];
            if (now - last > COOLDOWN) {
              lastRefetchAtRef.current = now;
              // schedule a silent refetch (don't await here to avoid recursion)
              fetchSnapshot({ silent: true }).catch((e) =>
                console.warn("snapshot retry failed", e)
              );
            } else {
              console.debug("useBinance: skipping refetch due to cooldown", s, {
                now,
                last,
                COOLDOWN,
              });
            }
            return;
          }
          const bups = toEntries(ev.b);
          const aups = toEntries(ev.a);
          setBids((cur) => {
            const out = applyUpdates(cur, bups, true);
            try {
              console.debug("useBinance: buffered bids change?", s, {
                prevTop: cur[0] ?? null,
                nextTop: out[0] ?? null,
                equal: JSON.stringify(cur[0]) === JSON.stringify(out[0]),
              });
            } catch (e) {}
            if (arraysEqual(cur, out)) return cur;
            setUpdateTick((t) => t + 1);
            return out;
          });
          setAsks((cur) => {
            const out = applyUpdates(cur, aups, false);
            try {
              console.debug("useBinance: buffered asks change?", s, {
                prevTop: cur[0] ?? null,
                nextTop: out[0] ?? null,
                equal: JSON.stringify(cur[0]) === JSON.stringify(out[0]),
              });
            } catch (e) {}
            if (arraysEqual(cur, out)) return cur;
            // updateTick already incremented when bids changed above; if only asks changed, increment here
            setUpdateTick((t) => t + 1);
            return out;
          });
          if (u != null) {
            setLastUpdateId(u);
            lastUpdateIdRef.current = u;
          }
          setUpdateTick((t) => t + 1);
        }
      } catch (e) {
        console.warn("snapshot failed", e);
      } finally {
        inFlightSnapshotRef.current = false;
        if (mounted && !silent) {
          console.debug("useBinance: setLoadingBook false", s);
          setLoadingBook(false);
        }
        console.debug("useBinance: fetchSnapshot end", s, { silent });
      }
    };

    // throttled handler: process latest event at most every 100ms
    let latest: DepthWsEvent | null = null;
    let timer: number | null = null;
    const flushLatest = () => {
      if (!latest) return;
      const ev = latest;
      latest = null;
      try {
        const bups = toEntries(ev.b);
        const aups = toEntries(ev.a);
        // Normalize IDs: prefer final update id `u`, fall back to `lastUpdateId` or `U`.
        const U = ev.U ?? ev.lastUpdateId ?? null;
        const u = ev.u ?? ev.lastUpdateId ?? null;
        const curLast = lastUpdateIdRef.current;
        console.debug("useBinance: flushLatest", s, {
          U,
          u,
          bLen: bups.length,
          aLen: aups.length,
          lastUpdateRef: curLast,
        });
        // Sequence validation: skip stale events, refetch on gaps
        if (u != null && curLast != null && u <= curLast) {
          console.debug("useBinance: flushLatest - stale event, skipping", s, {
            u,
            curLast,
          });
          return;
        }
        if (U != null && curLast != null && U > curLast + 1) {
          const now = Date.now();
          const last = lastRefetchAtRef.current ?? 0;
          const COOLDOWN = 2000;
          console.warn("useBinance: flushLatest detected gap", s, {
            U,
            curLast,
            last,
          });
          bufferRef.current = [];
          if (now - last > COOLDOWN) {
            lastRefetchAtRef.current = now;
            // re-run snapshot fetch to resync silently
            fetchSnapshot({ silent: true }).catch((e) =>
              console.warn("snapshot retry failed", e)
            );
          } else {
            console.debug(
              "useBinance: flushLatest skipping refetch due to cooldown",
              s,
              { now, last, COOLDOWN }
            );
          }
          return;
        }
        let changed = false;
        setBids((cur) => {
          const out = applyUpdates(cur, bups, true);
          try {
            console.debug("useBinance: bids updated (top)", s, out[0]);
            console.debug("useBinance: bids change?", s, {
              prevTop: cur[0] ?? null,
              nextTop: out[0] ?? null,
              equal: JSON.stringify(cur[0]) === JSON.stringify(out[0]),
            });
          } catch (e) {}
          if (arraysEqual(cur, out)) return cur;
          changed = true;
          return out;
        });
        setAsks((cur) => {
          const out = applyUpdates(cur, aups, false);
          try {
            console.debug("useBinance: asks updated (top)", s, out[0]);
            console.debug("useBinance: asks change?", s, {
              prevTop: cur[0] ?? null,
              nextTop: out[0] ?? null,
              equal: JSON.stringify(cur[0]) === JSON.stringify(out[0]),
            });
          } catch (e) {}
          if (arraysEqual(cur, out)) return cur;
          changed = true;
          return out;
        });
        // Update lastUpdateId using the best available id (u preferred, then U)
        if (u != null) {
          setLastUpdateId(u);
          lastUpdateIdRef.current = u;
        } else if (U != null) {
          setLastUpdateId(U);
          lastUpdateIdRef.current = U;
        }
        if (changed) setUpdateTick((t) => t + 1);
      } catch (e) {
        /* ignore */
      }
    };

    const onMessage = (ev: MessageEvent) => {
      try {
        const d: DepthWsEvent = JSON.parse(ev.data);
        // if snapshot not applied yet, buffer
        if (lastUpdateIdRef.current == null) {
          bufferRef.current.push(d);
          setDebugBufLen(bufferRef.current.length);
          return;
        }
        // keep latest and schedule flush
        latest = d;
        if (timer == null) {
          timer = window.setTimeout(() => {
            timer = null;
            flushLatest();
          }, 100) as unknown as number;
        }
      } catch (e) {
        // ignore
      }
    };

    // open ws after fetching snapshot so we don't miss data
    (async () => {
      await fetchSnapshot();
      try {
        const ws = new WebSocket(
          `wss://stream.binance.com:9443/ws/${sl}@depth20@100ms`
        );
        wsRef.current = ws;
        ws.addEventListener("message", onMessage as any);
        ws.addEventListener("error", (e) => console.warn("depth ws err", e));
        ws.addEventListener("close", () => {
          if (wsRef.current === ws) wsRef.current = null;
        });
      } catch (e) {
        console.warn("ws open failed", e);
      }

      // open trade websocket for last trade updates
      try {
        const tws = new WebSocket(
          `wss://stream.binance.com:9443/ws/${sl}@trade`
        );
        tradeWsRef.current = tws;
        tws.addEventListener("message", (ev: MessageEvent) => {
          try {
            const d = JSON.parse(ev.data);
            const tick = {
              price: parseFloat(d.p),
              qty: parseFloat(d.q),
              time: d.T,
              side: (d.m ? "sell" : "buy") as "buy" | "sell",
            };
            setLastTrade(tick);
            setRecentTrades((cur) => {
              const out = [tick, ...cur];
              return out.slice(0, 100);
            });
          } catch (e) {
            // ignore
          }
        });
        tws.addEventListener("error", (e) => console.warn("trade ws err", e));
        tws.addEventListener("close", () => {
          if (tradeWsRef.current === tws) tradeWsRef.current = null;
        });
      } catch (e) {
        console.warn("trade ws open failed", e);
      }
    })();

    return () => {
      mounted = false;
      try {
        if (wsRef.current) {
          try {
            wsRef.current.close();
          } catch (e) {}
          wsRef.current = null;
        }
        if (tradeWsRef.current) {
          try {
            tradeWsRef.current.close();
          } catch (e) {}
          tradeWsRef.current = null;
        }
      } catch (e) {}
      bufferRef.current = [];
      setDebugBufLen(0);
      // ensure any in-flight snapshot won't leave loading state behind
      try {
        inFlightSnapshotRef.current = false;
      } catch (e) {}
      try {
        setLoadingBook(false);
      } catch (e) {}
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
  }, [symbol]);

  const topBid = bids.length ? bids[0] : null;
  const topAsk = asks.length ? asks[0] : null;

  return {
    bids,
    asks,
    loadingBook,
    lastUpdateId,
    topBid,
    topAsk,
    debugBufLen,
    updateTick,
    lastTrade,
    recentTrades,
  };
}
