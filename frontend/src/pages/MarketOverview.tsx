import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "../api/client";
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Activity,
} from "lucide-react";

interface IndexData {
  name: string;
  level: number;
  change: number;
  changePct: number;
}

interface MarketBreadth {
  advances: number;
  declines: number;
  unchanged: number;
}

interface TopMover {
  symbol: string;
  name: string;
  price: number;
  changePct: number;
}

interface MarketOverviewData {
  indices: IndexData[];
  breadth: MarketBreadth;
  topGainers: TopMover[];
  topLosers: TopMover[];
}

export default function MarketOverview() {
  const { data, isLoading } = useQuery<MarketOverviewData>({
    queryKey: ["market-overview"],
    queryFn: () => fetchApi("/market/overview"),
    refetchInterval: 60000, // Poll every minute
  });

  if (isLoading) {
    return (
      <div className="text-gray-400 p-8 flex justify-center">
        Loading market data...
      </div>
    );
  }

  const {
    indices = [],
    breadth = { advances: 0, declines: 0, unchanged: 0 },
    topGainers = [],
    topLosers = [],
  } = data || {};
  const totalStocks =
    breadth.advances + breadth.declines + breadth.unchanged || 1;
  const advanceRatio = (breadth.advances / totalStocks) * 100;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold bg-gradient-to-r from-emerald-400 to-cyan-500 bg-clip-text text-transparent flex items-center gap-2">
          <Activity className="text-emerald-400" /> Live Market Overview
        </h1>
        <p className="text-gray-400 mt-1">
          Real-time snapshot of the Indian markets.
        </p>
      </div>

      {/* Indices Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {indices.map((idx) => {
          const isPositive = idx.change >= 0;
          return (
            <div
              key={idx.name}
              className="glass-card p-5 rounded-xl border border-white/5 relative overflow-hidden group"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                {isPositive ? (
                  <TrendingUp size={48} className="text-emerald-400" />
                ) : (
                  <TrendingUp
                    size={48}
                    className="text-red-400 transform rotate-180"
                  />
                )}
              </div>
              <h3 className="text-gray-400 font-medium text-sm">{idx.name}</h3>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white">
                  {idx.level.toLocaleString("en-IN", {
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div
                className={`mt-2 flex items-center gap-1 text-sm ${isPositive ? "text-emerald-400" : "text-red-400"}`}
              >
                {isPositive ? (
                  <ArrowUpRight size={16} />
                ) : (
                  <ArrowDownRight size={16} />
                )}
                <span>{Math.abs(idx.change).toFixed(2)}</span>
                <span>({Math.abs(idx.changePct).toFixed(2)}%)</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Market Breadth */}
        <div className="glass-card p-6 rounded-xl border border-white/5 col-span-1">
          <h3 className="text-lg font-medium text-white mb-6">
            Market Breadth
          </h3>
          <div className="relative pt-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-emerald-400 font-medium">
                {breadth.advances} Advances
              </span>
              <span className="text-red-400 font-medium">
                {breadth.declines} Declines
              </span>
            </div>
            <div className="h-3 w-full bg-white/10 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-1000"
                style={{ width: `${advanceRatio}%` }}
              />
              <div
                className="h-full bg-red-500 transition-all duration-1000"
                style={{ width: `${100 - advanceRatio}%` }}
              />
            </div>
            <div className="mt-6 flex justify-between items-center text-sm">
              <span className="text-gray-400">Unchanged</span>
              <span className="text-gray-300 font-medium">
                {breadth.unchanged}
              </span>
            </div>
          </div>
        </div>

        {/* Top Gainers */}
        <div className="glass-card p-6 rounded-xl border border-white/5 col-span-1">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-emerald-400" /> Top Gainers
          </h3>
          <div className="space-y-4">
            {topGainers.map((stock) => (
              <div
                key={stock.symbol}
                className="flex justify-between items-center p-2 rounded hover:bg-white/5 transition-colors"
              >
                <div>
                  <div className="font-medium text-white">{stock.symbol}</div>
                  <div className="text-xs text-gray-500 truncate w-32">
                    {stock.name}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-white">
                    ₹{stock.price.toFixed(2)}
                  </div>
                  <div className="text-sm text-emerald-400">
                    +{stock.changePct.toFixed(2)}%
                  </div>
                </div>
              </div>
            ))}
            {topGainers.length === 0 && (
              <div className="text-gray-500 text-sm">No data available</div>
            )}
          </div>
        </div>

        {/* Top Losers */}
        <div className="glass-card p-6 rounded-xl border border-white/5 col-span-1">
          <h3 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <TrendingUp
              size={18}
              className="text-red-400 transform rotate-180"
            />{" "}
            Top Losers
          </h3>
          <div className="space-y-4">
            {topLosers.map((stock) => (
              <div
                key={stock.symbol}
                className="flex justify-between items-center p-2 rounded hover:bg-white/5 transition-colors"
              >
                <div>
                  <div className="font-medium text-white">{stock.symbol}</div>
                  <div className="text-xs text-gray-500 truncate w-32">
                    {stock.name}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-white">
                    ₹{stock.price.toFixed(2)}
                  </div>
                  <div className="text-sm text-red-400">
                    {stock.changePct.toFixed(2)}%
                  </div>
                </div>
              </div>
            ))}
            {topLosers.length === 0 && (
              <div className="text-gray-500 text-sm">No data available</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
