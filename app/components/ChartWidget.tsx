"use client";

import React from "react";
import { useSymbol } from "../context/SymbolContext";

type Props = {
  symbol?: string; // e.g. "BINANCE:BTCUSDT"
  interval?: string; // e.g. "1"
  height?: number | string;
};

export default function ChartWidget({
  symbol: propSymbol,
  interval = "1",
  height = 480,
}: Props) {
  const { symbol: ctxSymbol } = useSymbol();
  const symbol = propSymbol || `BINANCE:${ctxSymbol}`;
  // TradingView provides an embeddable widget via iframe or script snippet.
  // We'll render the standard TradingView widget inside an iframe container.

  const iframeSrc = `https://s.tradingview.com/widgetembed/?frameElementId=tradingview_12345&symbol=${encodeURIComponent(
    symbol
  )}&interval=${encodeURIComponent(interval)}&h=${encodeURIComponent(
    String(height)
  )}&theme=dark&toolbar=1&studies=`;

  return (
    <div
      style={{
        width: "100%",
        height: typeof height === "number" ? `${height}px` : height,
      }}
    >
      <iframe
        title={`TradingView ${symbol}`}
        src={iframeSrc}
        style={{ width: "100%", height: "100%", border: "0" }}
        sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
      />
    </div>
  );
}
