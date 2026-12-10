import { useEffect, useRef, useMemo } from "react";
import { createChart, ColorType, LineSeries } from "lightweight-charts";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ZAxis,
} from "recharts";
import { fetchApi } from "../api/client";
import { useQuery } from "@tanstack/react-query";
import { useDateRange } from "../hooks/useDateRange";
import AssetPicker from "../components/ui/AssetPicker";
import DateRangePicker from "../components/ui/DateRangePicker";
import { Link } from "react-router-dom";
import { useActiveWatchlist } from "../hooks/useActiveWatchlist";
import { useSelectedAssets } from "../hooks/useSelectedAssets";
import { getAssetColor } from "../utils/colors";

// Lightweight Chart Wrapper Component
const LightweightChart = ({
  data,
  colors = { backgroundColor: "transparent", textColor: "#D9D9D9" },
}: any) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [selectedAssets] = useSelectedAssets();

  const keys = useMemo(() => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]).filter((k) => k !== "time" && k !== "date");
  }, [data]);

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const handleResize = () => {
      chart.applyOptions({ width: chartContainerRef.current?.clientWidth });
    };

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: colors.backgroundColor },
        textColor: colors.textColor,
      },
      width: chartContainerRef.current.clientWidth,
      height: 300,
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.1)" },
        horzLines: { color: "rgba(255, 255, 255, 0.1)" },
      },
    });
    chart.timeScale().fitContent();

    if (data && data.length > 0) {
      keys.forEach((key, idx) => {
        // We map the exact Asset string key to the selectedAssets array to ensure stable colors
        const color = getAssetColor(key, selectedAssets, idx);
        const series = chart.addSeries(LineSeries, { color, lineWidth: 2 });
        const seriesData = data.map((d: any) => ({
          time: d.date || d.time,
          value: d[key],
        }));
        series.setData(seriesData);
      });
    }

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [data, colors, keys, selectedAssets]);

  return (
    <div className="w-full">
      <div ref={chartContainerRef} className="w-full h-[300px]" />
    </div>
  );
};

export default function Dashboard() {
  const { watchlistData, clearActiveWatchlist } = useActiveWatchlist();
  const [range] = useDateRange("1Y");

  const [selectedAssets, setSelectedAssets] = useSelectedAssets();
  const activeAssets = selectedAssets.filter((a) => !a.isHidden);

  const { data, isLoading, isError, refetch } = useQuery<any>({
    queryKey: [
      "analysis-compare",
      activeAssets.map((a) => a.id).join(","),
      range,
    ],
    queryFn: () => {
      const ids = activeAssets.map((a) => a.id).join(",");
      if (!ids) return null;
      let url = `/analysis/compare?asset_ids=${ids}`;
      if (range !== "Max") {
        const years = parseInt(range);
        const d = new Date();
        d.setFullYear(d.getFullYear() - years);
        url += `&start_date=${d.toISOString().split("T")[0]}`;
      }
      return fetchApi<any>(url);
    },
    enabled: activeAssets.length > 0,
  });

  const chartColors = useMemo(
    () => ({
      backgroundColor: "transparent",
      textColor: "#9ca3af",
      lineColor: "#22d3ee",
    }),
    [],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Performance Dashboard</h2>
          <div className="flex items-center gap-6">
            <DateRangePicker />
            <div className="text-sm text-gray-400">
              Data Status: {isLoading ? "Fetching..." : "Loaded"}
            </div>
          </div>
        </div>
        <div>
          <AssetPicker
            selectedAssets={selectedAssets}
            onChange={setSelectedAssets}
            maxAssets={5}
          />
          {watchlistData && (
            <div className="flex justify-between items-center bg-cyan-900/30 border border-cyan-500/30 px-4 py-2 rounded-lg text-sm text-cyan-100 mt-2">
              <span>
                Loaded Watchlist: <strong>{watchlistData.name}</strong>
              </span>
              <button
                onClick={clearActiveWatchlist}
                className="text-cyan-400 hover:text-white underline text-xs"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="p-20 flex flex-col items-center justify-center text-center text-cyan-400 glass-card rounded-xl">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p>Analyzing market data...</p>
        </div>
      ) : isError ? (
        <div className="p-10 flex flex-col items-center justify-center text-center text-red-400 glass-card rounded-xl border border-red-500/20">
          <p className="mb-4">
            Failed to fetch analysis data. Please try again.
          </p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/40 text-red-400 rounded transition-colors border border-red-500/30"
          >
            Retry Analysis
          </button>
        </div>
      ) : !data ||
        Object.keys(data).length === 0 ||
        !data.cumulative ||
        data.cumulative.length === 0 ? (
        <div className="p-10 flex flex-col items-center justify-center text-center text-gray-400 glass-card rounded-xl">
          <p className="mb-4">
            No data available for the selected assets and time range.
          </p>
          <Link
            to="/settings"
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded transition-colors"
          >
            Go to Settings
          </Link>
        </div>
      ) : (
        <>
          {/* Metrics Cards */}
          {data?.metrics && data.metrics.length > 0 && (
            <div className="space-y-4">
              {data.metrics.map((assetMetric: any, assetIndex: number) => {
                const assetColor = getAssetColor(
                  assetMetric["Asset Name & Type"],
                  selectedAssets,
                  assetIndex,
                );
                return (
                  <div
                    key={assetIndex}
                    className="glass-card p-4 relative overflow-hidden"
                  >
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1 opacity-50"
                      style={{ backgroundColor: assetColor }}
                    />
                    <h3 className="text-sm font-semibold mb-4 text-white flex items-center gap-2 pl-3">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: assetColor }}
                      />
                      {assetMetric["Asset Name & Type"]}
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pl-3">
                      {[
                        {
                          label: "Total Return",
                          value: assetMetric["Total Return (%)"],
                        },
                        { label: "CAGR", value: assetMetric["CAGR (%)"] },
                        {
                          label: "Volatility",
                          value: assetMetric["Volatility (%)"],
                        },
                        {
                          label: "Sharpe Ratio",
                          value: assetMetric["Sharpe Ratio"],
                        },
                        {
                          label: "Max Drawdown",
                          value: assetMetric["Max Drawdown (%)"],
                        },
                      ].map((metric, i) => (
                        <div key={i} className="flex flex-col">
                          <span className="text-gray-500 text-xs mb-1 uppercase tracking-wider">
                            {metric.label}
                          </span>
                          <span
                            className="text-lg font-bold"
                            style={{ color: assetColor }}
                          >
                            {metric.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Main Chart */}
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold mb-4">
              Cumulative Returns (Base 100)
            </h3>
            <LightweightChart
              data={data?.cumulative || []}
              colors={chartColors}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold mb-4">Drawdown Chart</h3>
              <LightweightChart
                data={data?.drawdown || []}
                colors={{ ...chartColors, lineColor: "#ef4444" }}
              />
            </div>
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold mb-4">
                Risk-Return Scatter
              </h3>
              {data?.scatter && data.scatter.length > 0 && (
                <div className="flex flex-wrap gap-4 mb-3 px-2">
                  {data.scatter.map((entry: any, index: number) => (
                    <div
                      key={entry.name}
                      className="flex items-center gap-2 text-sm text-gray-300"
                    >
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{
                          backgroundColor: getAssetColor(
                            entry.name,
                            selectedAssets,
                            index,
                          ),
                        }}
                      ></div>
                      <span>
                        {entry.name.length > 30
                          ? entry.name.substring(0, 27) + "..."
                          : entry.name}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart
                    margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.1)"
                    />
                    <XAxis
                      type="number"
                      dataKey="volatility"
                      name="Risk (Volatility %)"
                      stroke="#8884d8"
                    />
                    <YAxis
                      type="number"
                      dataKey="cagr"
                      name="Return (CAGR %)"
                      stroke="#8884d8"
                    />
                    <ZAxis type="category" dataKey="name" name="Asset" />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      contentStyle={{
                        backgroundColor: "#0f0f13",
                        borderColor: "rgba(255,255,255,0.1)",
                      }}
                    />
                    <Scatter
                      name="Assets"
                      data={data?.scatter || []}
                      fill="#a78bfa"
                    >
                      {(data?.scatter || []).map(
                        (entry: any, index: number) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={getAssetColor(
                              entry.name,
                              selectedAssets,
                              index,
                            )}
                          />
                        ),
                      )}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
