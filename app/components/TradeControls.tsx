"use client";

import { useEffect, useMemo, useState } from "react";
import useTrades from "../hooks/useTrades";
import { useSymbol } from "../context/SymbolContext";
import useBinance from "../hooks/useBinance";
import useMarketPrices from "../hooks/useMarketPrices";
import usePendingOrders from "../hooks/usePendingOrders";

import TextField from "@mui/material/TextField";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Slider from "@mui/material/Slider";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

type SizeMode = "amount" | "total";

type PendingOrder = {
  id: string;
  symbol: string;
  side: "long" | "short";
  sizeMode: SizeMode;
  sizeValue: number; // amount or total USDT depending on mode
  limitPrice: number;
  leverage: number;
  marginMode: "cross" | "isolated";
  createdAt: number;
};

const ORDERS_KEY = "sorooshx_orders_v1";

function savePendingOrders(list: PendingOrder[]) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(list));
  } catch (e) {}
}

export default function TradeControls() {
  const { trades, openTrade, closeTrade, balance, deposit } = useTrades();
  const { symbol } = useSymbol();
  const { lastTrade } = useBinance(symbol);

  // Order form state
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [sizeMode, setSizeMode] = useState<SizeMode>("amount");
  const [sizeValue, setSizeValue] = useState<number>(0.001); // amount or total USDT
  const [limitPrice, setLimitPrice] = useState<number | "">("");
  const [leverage, setLeverage] = useState<number>(1);
  const [marginMode, setMarginMode] = useState<"cross" | "isolated">(
    "isolated"
  );
  const [percent, setPercent] = useState<number>(0);

  const {
    orders: pendingOrders,
    add: addPending,
    remove: removePending,
  } = usePendingOrders();

  // Watch prices for trades and pending orders. Include current symbol so market orders can use it.
  const watchedSymbols = useMemo(() => {
    const syms = new Set<string>();
    syms.add(symbol.toUpperCase());
    trades.forEach((t) => syms.add(t.symbol.toUpperCase()));
    pendingOrders.forEach((p) => syms.add(p.symbol.toUpperCase()));
    return Array.from(syms);
  }, [symbol, trades, pendingOrders]);

  const marketPrices = useMarketPrices(watchedSymbols);

  useEffect(() => {
    // persist pending orders when they change
    savePendingOrders(pendingOrders);
  }, [pendingOrders]);

  useEffect(() => {
    // Auto-execute pending limit orders when market price reaches limit
    if (pendingOrders.length === 0) return;
    const now = Date.now();
    // iterate over a copy to allow removal during loop
    pendingOrders.slice().forEach((o) => {
      const current = marketPrices[o.symbol.toUpperCase()];
      if (current == null) return; // no price yet
      const shouldExecute =
        o.side === "long" ? current <= o.limitPrice : current >= o.limitPrice;
      if (!shouldExecute) return;

      // compute size (amount) from sizeMode
      const entryPrice = current;
      let amount = o.sizeValue;
      if (o.sizeMode === "total") {
        // sizeValue is total USDT
        amount = o.sizeValue / entryPrice;
      }

      // Check margin (isolated) against current balance
      const notional = amount * entryPrice;
      const requiredMargin = notional / Math.max(1, o.leverage);
      if (o.marginMode === "isolated" && requiredMargin > balance) {
        // skip execution if not enough margin; could notify user
        return;
      }

      // execute: open trade with computed amount and price
      try {
        openTrade({
          symbol: o.symbol,
          side: o.side,
          size: amount,
          entryPrice,
          leverage: o.leverage,
          marginMode: o.marginMode,
        });
      } catch (e) {
        // ignore
      }
      // remove order
      removePending(o.id);
    });
  }, [marketPrices, pendingOrders, openTrade, balance]);

  // Helpers
  const format = (n: number) => (isFinite(n) ? n.toFixed(6) : "—");

  const onPercentChange = (p: number) => {
    setPercent(p);
    const curPrice =
      marketPrices[symbol.toUpperCase()] ?? lastTrade?.price ?? 0;
    if (sizeMode === "total") {
      // set total USDT based on balance
      setSizeValue((balance * p) / 100);
    } else {
      // amount mode: estimate amount = totalUSDT / price
      const total = (balance * p) / 100;
      if (curPrice > 0) setSizeValue(total / curPrice);
    }
  };

  const setAll = () => onPercentChange(100);

  const clampLeverage = (v: number) =>
    Math.max(1, Math.min(100, Math.floor(v)));

  const placeOrExecute = (actionSide: "long" | "short") => {
    // Validate inputs
    const sym = symbol.toUpperCase();
    const curMarketPrice = marketPrices[sym] ?? lastTrade?.price;

    const lv = clampLeverage(leverage);

    if (orderType === "market") {
      const entryPrice =
        curMarketPrice ?? parseFloat((Math.random() * 100 + 20000).toFixed(2));
      // compute amount
      let amount = sizeValue;
      if (sizeMode === "total") {
        amount = sizeValue / entryPrice;
      }
      // required margin
      const notional = amount * entryPrice;
      const requiredMargin = notional / Math.max(1, lv);
      if (marginMode === "isolated" && requiredMargin > balance) {
        alert(`Insufficient margin: need ${requiredMargin.toFixed(2)} USDT`);
        return;
      }
      openTrade({
        symbol: sym,
        side: actionSide,
        size: amount,
        entryPrice,
        leverage: lv,
        marginMode,
      });
      return;
    }

    // Limit order: must have limitPrice
    if (orderType === "limit") {
      const lp = typeof limitPrice === "number" ? limitPrice : NaN;
      if (!isFinite(lp) || lp <= 0) {
        alert("Please enter a valid limit price");
        return;
      }
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const po: PendingOrder = {
        id,
        symbol: sym,
        side: actionSide,
        sizeMode,
        sizeValue,
        limitPrice: lp,
        leverage: lv,
        marginMode,
        createdAt: Date.now(),
      };
      addPending(po);
      return;
    }
  };

  const cancelOrder = (id: string) => {
    removePending(id);
  };

  return (
    <Box>
      {/* <div className="mb-3 flex items-center justify-between">
        <div className="text-sm">
          Balance: <span className="font-medium">{balance.toFixed(2)}</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => deposit(100)}
            className="rounded bg-blue-600 px-2 py-1 text-white text-sm"
          >
            +100
          </button>
          <button
            onClick={() => deposit(500)}
            className="rounded bg-blue-600 px-2 py-1 text-white text-sm"
          >
            +500
          </button>
        </div>
      </div> */}

      {/* Order form */}

      <Stack spacing={2}>
        <Box display="flex" gap={2}>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Margin</InputLabel>
            <Select
              value={marginMode}
              label="Margin"
              onChange={(e) => setMarginMode(e.target.value as any)}
            >
              <MenuItem value="isolated">Isolated</MenuItem>
              <MenuItem value="cross">Cross</MenuItem>
            </Select>
          </FormControl>
          <TextField
            type="number"
            value={leverage}
            onChange={(e) => setLeverage(clampLeverage(Number(e.target.value)))}
            slotProps={{ htmlInput: { min: 1, max: 100 } }}
            size="small"
            sx={{ flex: 1 }}
          />
        </Box>

        <FormControl fullWidth size="small">
          <Select
            value={orderType}
            onChange={(e) => setOrderType(e.target.value as any)}
          >
            <MenuItem value="market">Market</MenuItem>
            <MenuItem value="limit">Limit</MenuItem>
          </Select>
        </FormControl>

        {orderType === "limit" && (
          <TextField
            label="Limit price"
            type="number"
            value={limitPrice as any}
            onChange={(e) =>
              setLimitPrice(e.target.value === "" ? "" : Number(e.target.value))
            }
            size="small"
            fullWidth
          />
        )}

        <Box display="flex" alignItems="center">
          <FormControl size="small">
            <Select
              value={sizeMode}
              onChange={(e) => e && setSizeMode(e.target.value)}
            >
              <MenuItem value="amount">
                Amount ({symbol.replace("USDT", "")})
              </MenuItem>
              <MenuItem value="total">Total (USDT)</MenuItem>
            </Select>
          </FormControl>
          <TextField
            type="number"
            value={sizeValue}
            onChange={(e) => setSizeValue(Number(e.target.value))}
            size="small"
            sx={{ ml: 1, flex: 1, fontSize: 12 }}
          />
        </Box>

        <Box>
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            mb={1}
          >
            <Typography variant="caption">Percent</Typography>
            <Button size="small" onClick={setAll}>
              All
            </Button>
          </Box>
          <Box display="flex" alignItems="center" gap={2}>
            <Slider
              value={percent}
              onChange={(_, v) => onPercentChange(v as number)}
              aria-labelledby="percent-slider"
              sx={{ flex: 1 }}
            />
            <Typography variant="body2">{percent}%</Typography>
          </Box>
        </Box>

        <Box display="flex" gap={2}>
          <Button
            variant="contained"
            color="success"
            fullWidth
            onClick={() => placeOrExecute("long")}
          >
            Buy / Long
          </Button>
          <Button
            variant="contained"
            color="error"
            fullWidth
            onClick={() => placeOrExecute("short")}
          >
            Sell / Short
          </Button>
        </Box>
      </Stack>

      {/* Pending limit orders */}
      <div className="mt-4">
        <h3 className="font-medium">Pending Orders</h3>
        <div className="space-y-2 mt-2">
          {pendingOrders.length === 0 && (
            <div className="text-sm text-zinc-500">No pending orders</div>
          )}
          {pendingOrders.map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between rounded border p-2"
            >
              <div className="text-sm">
                <div>
                  {o.symbol} — {o.side.toUpperCase()} @ {o.limitPrice}
                </div>
                <div className="text-xs text-zinc-500">
                  {o.sizeMode === "amount"
                    ? `amt ${format(o.sizeValue)}`
                    : `total ${o.sizeValue.toFixed(2)} USDT`}{" "}
                  — lev {o.leverage} — {o.marginMode}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-xs text-zinc-600">
                  {new Date(o.createdAt).toLocaleTimeString()}
                </div>
                <button
                  onClick={() => cancelOrder(o.id)}
                  className="rounded bg-zinc-200 px-2 py-1 text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Open Trades list (unchanged) */}
      <div className="mt-4">
        <h3 className="font-medium">Open Trades</h3>
        <div className="space-y-2 mt-2">
          {trades.length === 0 && (
            <div className="text-sm text-zinc-500">No trades yet</div>
          )}
          {trades.map((t) => {
            // prefer trade-specific market price
            const tradePrice = marketPrices[t.symbol.toUpperCase()];
            const mark = tradePrice !== undefined ? tradePrice : t.entryPrice;
            const sign = t.side === "long" ? 1 : -1;
            const unrealized = !t.closedAt
              ? (mark - t.entryPrice) * t.size * sign * t.leverage
              : 0;
            const realized =
              t.closedAt && t.exitPrice
                ? (t.exitPrice - t.entryPrice) * t.size * sign * t.leverage
                : 0;
            const pnl = t.closedAt ? realized : unrealized;
            const pnlClass = pnl >= 0 ? "text-green-600" : "text-red-600";

            return (
              <div
                key={t.id}
                className="flex items-center justify-between rounded border p-2"
              >
                <div className="text-sm">
                  <div>
                    {t.symbol} — {t.side.toUpperCase()} @ {t.entryPrice}
                  </div>
                  <div className="text-xs text-zinc-500">
                    size {t.size} — lev {t.leverage} — {t.marginMode}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className={`${pnlClass} font-medium`}>
                    {pnl.toFixed(2)}
                  </div>
                  {!t.closedAt ? (
                    <button
                      onClick={() =>
                        closeTrade(
                          t.id,
                          tradePrice !== undefined ? tradePrice : t.entryPrice
                        )
                      }
                      className="rounded bg-red-500 px-3 py-1 text-white text-sm"
                    >
                      Close
                    </button>
                  ) : (
                    <div className="text-xs">Closed</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Box>
  );
}
