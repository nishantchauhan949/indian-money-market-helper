import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Label,
} from "recharts";
import DateRangePicker from "../components/ui/DateRangePicker";
import { Link } from "react-router-dom";
import { useEffect, useRef, useMemo } from "react";
import { createChart, ColorType, LineSeries } from "lightweight-charts";
import { fetchApi } from "../api/client";
import { useQuery } from "@tanstack/react-query";
import AssetPicker from "../components/ui/AssetPicker";
import { useActiveWatchlist } from "../hooks/useActiveWatchlist";
import { useDateRange } from "../hooks/useDateRange";
import { useSelectedAssets } from "../hooks/useSelectedAssets";
import { useDualSyncState } from "../hooks/useDualSyncState";
import { getAssetColor } from "../utils/colors";

// Lightweight Chart Wrapper for Line Charts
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

export default function RollingReturns() {
  const [currentRange] = useDateRange("3Y"); // Used for window

  const { watchlistData, clearActiveWatchlist, watchlistBenchmark } =
    useActiveWatchlist();
  const [selectedAssets, setSelectedAssets] = useSelectedAssets();
  const activeAssets = selectedAssets.filter((a) => !a.isHidden);

  const [benchmark, setBenchmark] = useDualSyncState<any>(
    "rollingBenchmark",
    null,
    JSON.stringify,
    (str) => {
      try {
        return JSON.parse(str);
      } catch {
        return null;
      }
    },
  );

  useEffect(() => {
    if (watchlistBenchmark) {
      setBenchmark(watchlistBenchmark);
    }
  }, [watchlistBenchmark, setBenchmark]);

  const chartColors = useMemo(
    () => ({
      backgroundColor: "transparent",
      lineColor: "#a78bfa",
      textColor: "#D9D9D9",
    }),
    [],
  );

  const { data, isLoading, isError, refetch } = useQuery<any>({
    queryKey: [
      "analysis-rolling",
      activeAssets.map((a) => a.id).join(","),
      benchmark?.id,
      currentRange,
    ],
    queryFn: () => {
      const ids = activeAssets.map((a) => a.id).join(",");
      if (!ids || !benchmark?.id) return null;
      return fetchApi<any>(
        `/analysis/rolling?asset_ids=${ids}&benchmark_id=${benchmark.id}&window=${currentRange}`,
      );
    },
    enabled: activeAssets.length > 0 && !!benchmark?.id,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Rolling Returns Analysis</h2>
          <div className="flex items-center gap-6">
            <DateRangePicker />
            <div className="text-sm text-gray-400 whitespace-nowrap">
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
        <div className="flex items-center gap-4 mt-2">
          <span className="text-sm text-gray-400 min-w-max">Benchmark:</span>
          <div className="flex-grow max-w-[400px]">
            <AssetPicker
              selectedAssets={benchmark ? [benchmark] : []}
              onChange={(assets) =>
                setBenchmark(assets.length > 0 ? assets[0] : null)
              }
              maxAssets={1}
              colorContextAssets={activeAssets}
            />
          </div>
        </div>
      </div>

      {!benchmark?.id ? (
        <div className="p-20 flex flex-col items-center justify-center text-center text-cyan-400 glass-card rounded-xl">
          <p className="text-lg">
            Please select a benchmark to view rolling returns analysis.
          </p>
        </div>
      ) : isLoading ? (
        <div className="p-20 flex flex-col items-center justify-center text-center text-cyan-400 glass-card rounded-xl">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p>Analyzing rolling returns...</p>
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
      ) : !data || !data.series || data.series.length === 0 ? (
        <div className="p-10 flex flex-col items-center justify-center text-center text-gray-400 glass-card rounded-xl">
          <p className="mb-4">
            No data available for the selected assets and benchmark.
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
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold mb-4">
              Rolling Excess Return vs Benchmark ({currentRange})
            </h3>
            <LightweightChart
              data={data?.excess_return || []}
              colors={chartColors}
            />
          </div>

          <div className="glass-card p-6">
            <div className="mb-4">
              <h3 className="text-lg font-semibold">
                Rolling Returns Distribution ({currentRange})
              </h3>
              <p className="text-sm text-gray-400 mt-1">
                Shows the historical probability of achieving specific
                annualized returns over a {currentRange} investment window.*
              </p>
            </div>
            <div className="w-full h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data?.distribution || []}
                  margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.1)"
                  />
                  <XAxis dataKey="bucket" stroke="#8884d8">
                    <Label
                      value="Annualized Return Range"
                      offset={-15}
                      position="insideBottom"
                      fill="#9ca3af"
                      fontSize={12}
                    />
                  </XAxis>
                  <YAxis stroke="#8884d8" tickFormatter={(val) => `${val}%`}>
                    <Label
                      value="% of Historical Periods"
                      angle={-90}
                      position="insideLeft"
                      fill="#9ca3af"
                      fontSize={12}
                      style={{ textAnchor: "middle" }}
                    />
                  </YAxis>
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "#0f0f13",
                      borderColor: "rgba(255,255,255,0.1)",
                    }}
                    formatter={(value: any, name: any) => [
                      `${parseFloat(value).toFixed(1)}% of periods`,
                      name,
                    ]}
                  />
                  <Legend verticalAlign="top" height={36} />
                  {selectedAssets.map((asset, i) => (
                    <Bar
                      key={asset.id}
                      dataKey={asset.name}
                      name={asset.name}
                      fill={getAssetColor(asset.name, selectedAssets, i)}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold mb-4">Summary Statistics</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="pb-3 text-gray-400 font-medium">Asset</th>
                  <th className="pb-3 text-gray-400 font-medium">Average</th>
                  <th className="pb-3 text-gray-400 font-medium">Median</th>
                  <th className="pb-3 text-gray-400 font-medium">Min</th>
                  <th className="pb-3 text-gray-400 font-medium">Max</th>
                  <th className="pb-3 text-gray-400 font-medium">% Positive</th>
                </tr>
              </thead>
              <tbody>
                {(data?.summary || []).map((row: any, i: number) => (
                  <tr key={i} className="border-b border-white/5">
                    <td className="py-3 font-semibold text-white">
                      {row.asset}
                    </td>
                    <td className="py-3">{row.avg.toFixed(2)}%</td>
                    <td className="py-3">{row.median.toFixed(2)}%</td>
                    <td
                      className={`py-3 ${row.min < 0 ? "text-red-400" : "text-green-400"}`}
                    >
                      {row.min.toFixed(2)}%
                    </td>
                    <td
                      className={`py-3 ${row.max < 0 ? "text-red-400" : "text-green-400"}`}
                    >
                      {row.max.toFixed(2)}%
                    </td>
                    <td className="py-3">{row.positive_pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="glass-card p-6 mt-8 border-l-4 border-cyan-500">
            <h3 className="text-lg font-semibold mb-3">
              Methodology & Calculations
            </h3>
            <div className="space-y-3 text-sm text-gray-300">
              <p>
                <strong>Rolling Returns</strong> measure the annualized return
                of an investment over a specific time window (e.g., 3 Years),
                shifted forward one day at a time. This removes "timing luck"
                (buying at the absolute bottom or top) and shows the true
                consistency of an asset.
              </p>
              <p>
                <strong>*Time Horizon Selection:</strong> The date range toggle
                at the top of the page dictates the{" "}
                <strong>Rolling Window Size</strong>. For example, selecting
                "3Y" will calculate the 3-Year CAGR for every single trading day
                in the asset's history.
                <em>
                  Note: Selecting "Max" or "YTD" will mathematically default to
                  a 1-Year rolling window.
                </em>
              </p>
              <p>
                <strong>Distribution Histogram:</strong> This chart answers the
                question:{" "}
                <em>
                  "If I had randomly invested on any day in history and held for
                  the selected time horizon, what are the odds I would have
                  achieved X% returns?"
                </em>{" "}
                The Y-Axis represents the percentage of all historical periods
                that fell into that return bucket.
              </p>
              <p>
                <strong>Apples-to-Apples Comparison:</strong> To ensure
                fairness, when a benchmark is selected, the historical data for
                all assets is strictly truncated to match the exact dates
                available for the benchmark.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
