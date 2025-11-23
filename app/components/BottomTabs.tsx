"use client";

import React from "react";
import Box from "@mui/material/Box";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import useTrades from "../hooks/useTrades";
import useMarketPrices from "../hooks/useMarketPrices";
import { PendingOrder } from "../lib/pendingOrders";
import usePendingOrders from "../hooks/usePendingOrders";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
// (duplicate import removed)

function a11yProps(index: number) {
  return {
    id: `simple-tab-${index}`,
    "aria-controls": `simple-tabpanel-${index}`,
  };
}

export default function BottomTabs() {
  const [value, setValue] = React.useState(0);
  const { trades, updateTrade } = useTrades();
  const tradeSymbols = Array.from(
    new Set(trades.map((t) => t.symbol.toUpperCase()))
  );
  const prices = useMarketPrices(tradeSymbols);
  const { orders: pending, remove: removePending } = usePendingOrders();
  const cancelPending = (id: string) => removePending(id);

  // TP/SL dialog
  const [tpDialogOpen, setTpDialogOpen] = React.useState(false);
  const [tpTarget, setTpTarget] = React.useState<string | null>(null);
  const [tpValue, setTpValue] = React.useState<number | "">("");
  const [slValue, setSlValue] = React.useState<number | "">("");

  const openTpDialogForSymbol = (symbol: string) => {
    setTpTarget(symbol);
    // prefill with first open trade's tp/sl for this symbol if exists
    const openTrade = trades.find(
      (t) => t.symbol.toUpperCase() === symbol && !t.closedAt
    );
    setTpValue(openTrade?.tp ?? "");
    setSlValue(openTrade?.sl ?? "");
    setTpDialogOpen(true);
  };

  const handleSaveTpSl = () => {
    if (!tpTarget) return;
    const tp = tpValue === "" ? null : Number(tpValue);
    const sl = slValue === "" ? null : Number(slValue);
    const targets = trades.filter(
      (t) => t.symbol.toUpperCase() === tpTarget && !t.closedAt
    );
    for (const t of targets) {
      updateTrade(t.id, { tp, sl });
    }
    setTpDialogOpen(false);
    setTpTarget(null);
  };

  const handleChange = (event: React.SyntheticEvent, newValue: number) => {
    setValue(newValue);
  };

  // Aggregate positions by symbol
  const positions = React.useMemo(() => {
    const map: Record<string, any> = {};
    for (const t of trades) {
      const sym = t.symbol.toUpperCase();
      if (!map[sym]) {
        map[sym] = {
          symbol: sym,
          base: 0,
          notional: 0,
          leverage: t.leverage,
          marginMode: t.marginMode,
          entryPrice: t.entryPrice,
        };
      }
      const sign = t.side === "long" ? 1 : -1;
      map[sym].base += t.size * sign;
      map[sym].notional += t.size * t.entryPrice * sign;
    }
    return Object.values(map);
  }, [trades]);

  return (
    <Box sx={{ width: "100%", mt: 4 }}>
      <Paper>
        <Tabs value={value} onChange={handleChange} aria-label="bottom tabs">
          <Tab label="Positions" {...a11yProps(0)} />
          <Tab label="Orders" {...a11yProps(1)} />
          <Tab label="Balances" {...a11yProps(2)} />
          <Tab label="History" {...a11yProps(3)} />
        </Tabs>
      </Paper>

      <Box sx={{ mt: 2 }} hidden={value !== 0}>
        <Typography variant="h6">Positions</Typography>
        <TableContainer component={Paper} sx={{ mt: 1 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Pair</TableCell>
                <TableCell>Position (base)</TableCell>
                <TableCell>Margin (USDT)</TableCell>
                <TableCell>Mark Price</TableCell>
                <TableCell>MMR</TableCell>
                <TableCell>Unrealized PnL</TableCell>
                <TableCell>TP/SL</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {positions.map((p: any) => {
                const mark = prices[p.symbol] ?? p.entryPrice;
                const unrealized = (mark - p.entryPrice) * p.base * p.leverage;
                const mmr = Math.max(0.01 * Math.abs(p.notional), 1); // simple placeholder
                return (
                  <TableRow key={p.symbol}>
                    <TableCell>{p.symbol}</TableCell>
                    <TableCell>{p.base.toFixed(6)}</TableCell>
                    <TableCell>
                      {(Math.abs(p.notional) / Math.max(1, p.leverage)).toFixed(
                        2
                      )}
                    </TableCell>
                    <TableCell>{mark.toFixed(2)}</TableCell>
                    <TableCell>{mmr.toFixed(2)}</TableCell>
                    <TableCell
                      style={{ color: unrealized >= 0 ? "#1ec26b" : "#ff6b6b" }}
                    >
                      {unrealized.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        onClick={() => openTpDialogForSymbol(p.symbol)}
                      >
                        Set TP/SL
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Box hidden={value !== 1}>
        <Typography variant="h6">Orders</Typography>
        <Box mt={1}>
          {pending.length === 0 && (
            <Typography className="text-zinc-500">No pending orders</Typography>
          )}
          {pending.map((o: any) => (
            <Paper key={o.id} sx={{ p: 1, mb: 1 }}>
              <Box
                display="flex"
                justifyContent="space-between"
                alignItems="center"
              >
                <Box>
                  <Typography>
                    {o.symbol} — {o.side.toUpperCase()} @ {o.limitPrice}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {o.sizeMode === "amount"
                      ? `amt ${o.sizeValue}`
                      : `total ${o.sizeValue} USDT`}
                  </Typography>
                </Box>
                <Button size="small" onClick={() => cancelPending(o.id)}>
                  Cancel
                </Button>
              </Box>
            </Paper>
          ))}
        </Box>
      </Box>

      <Box hidden={value !== 2}>
        <Typography variant="h6">Balances</Typography>
        <Typography variant="body2">
          Balances summary will appear here.
        </Typography>
      </Box>

      <Box hidden={value !== 3}>
        <Typography variant="h6">History</Typography>
        <Typography variant="body2">
          Filled orders and trade history will appear here.
        </Typography>
      </Box>
      {/* TP/SL Dialog */}
      <Dialog open={tpDialogOpen} onClose={() => setTpDialogOpen(false)}>
        <DialogTitle>Set TP / SL for {tpTarget ?? ""}</DialogTitle>
        <DialogContent>
          <TextField
            label="Take Profit (price)"
            type="number"
            value={tpValue as any}
            onChange={(e) =>
              setTpValue(e.target.value === "" ? "" : Number(e.target.value))
            }
            fullWidth
            margin="dense"
          />
          <TextField
            label="Stop Loss (price)"
            type="number"
            value={slValue as any}
            onChange={(e) =>
              setSlValue(e.target.value === "" ? "" : Number(e.target.value))
            }
            fullWidth
            margin="dense"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTpDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveTpSl} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
