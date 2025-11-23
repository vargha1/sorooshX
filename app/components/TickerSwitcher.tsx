"use client";

import React, { useState } from "react";
import { useSymbol } from "../context/SymbolContext";

export default function TickerSwitcher() {
  const { symbol, setSymbol } = useSymbol();
  const [input, setInput] = useState(symbol);

  const handleApply = () => {
    const clean = input.replace(/[^a-zA-Z0-9]/g, "");
    setSymbol(clean.toUpperCase());
  };

  return (
    <div className="flex gap-2">
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className="flex-1 rounded border px-2 py-1"
      />
      <button
        onClick={handleApply}
        className="rounded bg-sky-600 px-3 py-1 text-white"
      >
        Apply
      </button>
    </div>
  );
}
