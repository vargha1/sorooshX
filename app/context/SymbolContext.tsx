"use client";

import React, { createContext, useContext, useState } from "react";

type SymbolContextValue = {
  symbol: string;
  setSymbol: (s: string) => void;
};

const SymbolContext = createContext<SymbolContextValue | null>(null);

export const SymbolProvider = ({ children }: { children: React.ReactNode }) => {
  const [symbol, setSymbol] = useState("BTCUSDT");
  return (
    <SymbolContext.Provider value={{ symbol, setSymbol }}>
      {children}
    </SymbolContext.Provider>
  );
};

export const useSymbol = () => {
  const ctx = useContext(SymbolContext);
  if (!ctx) throw new Error("useSymbol must be used within SymbolProvider");
  return ctx;
};
