"use client";

import React from "react";
import ChartWidget from "./ChartWidget";
import ChartHeader from "./ChartHeader";

import { useSymbol } from "../context/SymbolContext";

export default function ClientChartWrapper() {
  const { symbol } = useSymbol();
  return (
    <div>
      <ChartHeader symbolProp={symbol} />
      <ChartWidget />
    </div>
  );
}
