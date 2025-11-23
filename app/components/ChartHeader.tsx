"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import SearchIcon from "@mui/icons-material/Search";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import Divider from "@mui/material/Divider";
import Button from "@mui/material/Button";
import useTicker24 from "../hooks/useTicker24";
import { useSymbol } from "../context/SymbolContext";
import { TOP_PAIRS, searchPairs } from "../lib/pairs";

const HISTORY_KEY = "sorooshx_symbol_history_v1";

function loadHistory(): string[] {
  try {
    if (typeof window === "undefined") return [];
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch (e) {
    return [];
  }
}

function saveHistory(list: string[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch (e) {}
}

export default function ChartHeader({ symbolProp }: { symbolProp?: string }) {
  const { symbol: ctxSymbol } = useSymbol();
  const symbol = (symbolProp || ctxSymbol).toUpperCase();
  const data = useTicker24(symbol);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [allPairs, setAllPairs] = React.useState<string[]>(TOP_PAIRS.slice());
  const [history, setHistory] = React.useState<string[]>(() => loadHistory());

  React.useEffect(() => {
    // try to fetch exchange symbols list once (small, cached)
    let mounted = true;
    fetch("https://api.binance.com/api/v3/exchangeInfo")
      .then((r) => r.json())
      .then((j) => {
        if (!mounted) return;
        const s = (j.symbols || []).map((x: any) => x.symbol).filter(Boolean);
        // keep TOP_PAIRS on top, followed by rest
        const rest = s.filter((p: string) => !TOP_PAIRS.includes(p));
        setAllPairs([...TOP_PAIRS, ...rest]);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const results = React.useMemo(() => {
    if (!query) return allPairs.slice(0, 200);
    return searchPairs(query, allPairs).slice(0, 200);
  }, [query, allPairs]);

  const { setSymbol } = useSymbol();

  const pick = (s: string) => {
    setSymbol(s);
    const next = [s, ...history.filter((x) => x !== s)].slice(0, 20);
    setHistory(next);
    saveHistory(next);
    setOpen(false);
  };

  return (
    <Box
      display="flex"
      justifyContent="space-between"
      alignItems="center"
      mb={2}
    >
      <Box>
        <Box display="flex" alignItems="center" gap={1}>
          <Typography variant="h6">{symbol}</Typography>
          <IconButton
            size="small"
            onClick={() => setOpen(true)}
            aria-label="change symbol"
          >
            <SearchIcon />
          </IconButton>
        </Box>
        <Typography variant="body2" color="text.secondary">
          Pair price: {data.price ? data.price.toFixed(2) : "—"}
        </Typography>
      </Box>
      <Box display="flex" gap={3}>
        <Typography variant="body2">
          24h Change: {data.priceChangePercent?.toFixed(2) ?? "—"}%
        </Typography>
        <Typography variant="body2">
          24h Low: {data.lowPrice?.toFixed(2) ?? "—"}
        </Typography>
        <Typography variant="body2">
          24h Vol (BTC): {data.volumeBTC ? data.volumeBTC.toFixed(4) : "—"}
        </Typography>
        <Typography variant="body2">
          24h Vol (USDT): {data.quoteVolume ? data.quoteVolume.toFixed(2) : "—"}
        </Typography>
      </Box>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Change Symbol</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            placeholder="Search pair (e.g. BTCUSDT or BTC)
            "
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            margin="dense"
          />

          <Typography variant="subtitle2" sx={{ mt: 1 }}>
            Top pairs
          </Typography>
          <List disablePadding>
            {TOP_PAIRS.map((p) => (
              <ListItem key={p} disablePadding>
                <ListItemButton onClick={() => pick(p)}>
                  <ListItemText primary={p} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
          <Divider sx={{ my: 1 }} />

          <Typography variant="subtitle2">History</Typography>
          <List disablePadding>
            {history.length === 0 && (
              <ListItem>
                <ListItemText primary="No recent" />
              </ListItem>
            )}
            {history.map((h) => (
              <ListItem key={h} disablePadding>
                <ListItemButton onClick={() => pick(h)}>
                  <ListItemText primary={h} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
          <Divider sx={{ my: 1 }} />

          <Typography variant="subtitle2">Results</Typography>
          <List disablePadding sx={{ maxHeight: 300, overflow: "auto" }}>
            {results.map((r) => (
              <ListItem key={r} disablePadding>
                <ListItemButton onClick={() => pick(r)}>
                  <ListItemText primary={r} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>

          <Box display="flex" gap={1} justifyContent="flex-end" mt={2}>
            <Button
              onClick={() => {
                setQuery("");
                setHistory([]);
                saveHistory([]);
              }}
            >
              Clear history
            </Button>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
