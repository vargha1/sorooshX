import TradeControls from "./components/TradeControls";
import { SymbolProvider } from "./context/SymbolContext";
import TickerSwitcher from "./components/TickerSwitcher";
import OrderBook from "./components/OrderBook";
import ClientChartWrapper from "./components/ClientChartWrapper";
import BottomTabs from "./components/BottomTabs";

export default function Home() {
  return (
    <SymbolProvider>
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
        <main className="flex min-h-screen w-full max-w-5xl flex-col items-center gap-8 py-12 px-6 bg-white dark:bg-black sm:items-start">
          <h1 className="text-2xl font-semibold">
            SorooshX — Trading Simulator
          </h1>

          <div className="w-full rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <ClientChartWrapper />
          </div>

          <div className="mt-4 flex w-full gap-4">
            <div className="w-2/3 rounded-lg border border-zinc-200 bg-white p-4">
              <OrderBook />
            </div>
            <div className="w-1/3 space-y-4">
              <div className="rounded-lg border border-zinc-200 bg-white p-4">
                <TradeControls />
              </div>
            </div>
          </div>
          <div className="w-full">
            <BottomTabs />
          </div>
        </main>
      </div>
    </SymbolProvider>
  );
}
