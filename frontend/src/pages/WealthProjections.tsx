import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import AssetPicker from "../components/ui/AssetPicker";
import NumericInput from "../components/ui/NumericInput";
import { useActiveWatchlist } from "../hooks/useActiveWatchlist";
import { fetchApi } from "../api/client";
import { useQuery } from "@tanstack/react-query";
import { useSelectedAssets } from "../hooks/useSelectedAssets";
import { useDualSyncState } from "../hooks/useDualSyncState";
import { getAssetColor } from "../utils/colors";

export default function WealthProjections() {
  const { watchlistData, clearActiveWatchlist } = useActiveWatchlist();

  const [lumpSum, setLumpSum] = useDualSyncState<number>(
    "lumpsum",
    100000,
    String,
    Number,
  );
  const [sip, setSip] = useDualSyncState<number>("sip", 20000, String, Number);
  const [stepUpPct, setStepUpPct] = useDualSyncState<number>(
    "stepup",
    10,
    String,
    Number,
  );
  const [projectionYears, setProjectionYears] = useDualSyncState<number>(
    "years",
    10,
    String,
    Number,
  );

  // Scenarios toggle state
  const serializeBool = (b: boolean) => (b ? "1" : "0");
  const deserializeBool = (s: string) => s === "1";

  const [showExpected, setShowExpected] = useDualSyncState<boolean>(
    "show_exp",
    true,
    serializeBool,
    deserializeBool,
  );
  const [showAverage, setShowAverage] = useDualSyncState<boolean>(
    "show_avg",
    true,
    serializeBool,
    deserializeBool,
  );
  const [showPessimistic, setShowPessimistic] = useDualSyncState<boolean>(
    "show_pess",
    true,
    serializeBool,
    deserializeBool,
  );
  const [showBlackSwan, setShowBlackSwan] = useDualSyncState<boolean>(
    "show_bs",
    true,
    serializeBool,
    deserializeBool,
  );

  // Asset picker state
  const [selectedAssets, setSelectedAssets] = useSelectedAssets();
  const activeAssets = selectedAssets.filter((a) => !a.isHidden);

  const { data, isLoading, isError, refetch } = useQuery<any>({
    queryKey: ["analysis-metrics", activeAssets.map((a) => a.id).join(",")],
    queryFn: () => {
      const ids = activeAssets.map((a) => a.id).join(",");
      if (!ids) return null;
      return fetchApi<any>(`/analysis/metrics?asset_ids=${ids}`);
    },
    enabled: activeAssets.length > 0,
  });

  const { lumpSumData, sipData } = useMemo(() => {
    const lsData = [];
    const sData = [];

    const activeMetrics = data?.assets || [];

    for (const asset of activeMetrics) {
      const { name, cagr, vol, maxDd, meanCagr } = asset;
      // Convert metrics from percentages to decimals for math
      const cagrDec = cagr / 100;
      const volDec = vol / 100;
      const maxDdDec = maxDd / 100;
      const meanCagrDec = meanCagr / 100;
      const pessimisticCagrDec = cagrDec - volDec;

      // 1. Lump Sum Calculation
      const expectedLs = lumpSum * Math.pow(1 + cagrDec, projectionYears);
      const averageLs = lumpSum * Math.pow(1 + meanCagrDec, projectionYears);
      const pessimisticLs =
        lumpSum * Math.pow(1 + pessimisticCagrDec, projectionYears);
      const blackSwanLs = expectedLs * (1 + maxDdDec);

      lsData.push({
        name,
        Expected: Math.round(expectedLs),
        Average: Math.round(averageLs),
        Pessimistic: Math.round(pessimisticLs),
        BlackSwan: Math.round(blackSwanLs),
      });

      // 2. SIP Calculation
      const r_m = Math.pow(1 + cagrDec, 1 / 12) - 1;
      const r_m_avg = Math.pow(1 + meanCagrDec, 1 / 12) - 1;
      const r_m_pess = Math.pow(1 + pessimisticCagrDec, 1 / 12) - 1;
      const months = projectionYears * 12;

      let expectedSip = 0,
        averageSip = 0,
        pessimisticSip = 0;
      let currentMonthlySip = sip;

      for (let m = 1; m <= months; m++) {
        const monthsRemaining = months - m + 1;
        expectedSip += currentMonthlySip * Math.pow(1 + r_m, monthsRemaining);
        averageSip +=
          currentMonthlySip * Math.pow(1 + r_m_avg, monthsRemaining);
        pessimisticSip +=
          currentMonthlySip * Math.pow(1 + r_m_pess, monthsRemaining);

        if (m % 12 === 0) {
          currentMonthlySip *= 1 + stepUpPct / 100;
        }
      }

      const blackSwanSip = expectedSip * (1 + maxDdDec);

      sData.push({
        name,
        Expected: Math.round(expectedSip),
        Average: Math.round(averageSip),
        Pessimistic: Math.round(pessimisticSip),
        BlackSwan: Math.round(blackSwanSip),
      });
    }

    return { lumpSumData: lsData, sipData: sData };
  }, [lumpSum, sip, stepUpPct, projectionYears, data?.assets]);

  const formatCurrency = (val: number) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    return `₹${val.toLocaleString()}`;
  };

  const CustomXAxisTick = (props: any) => {
    const { x, y, payload } = props;
    const assetColor = getAssetColor(payload.value, activeAssets);
    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={0}
          y={0}
          dy={16}
          textAnchor="end"
          fill={assetColor}
          transform="rotate(-35)"
          fontSize={12}
          fontWeight={600}
          className="transition-colors"
        >
          {payload.value.length > 25
            ? payload.value.substring(0, 22) + "..."
            : payload.value}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Wealth Projections</h2>
          <div className="text-sm text-gray-400 whitespace-nowrap">
            Data Status: {isLoading ? "Fetching..." : "Loaded"}
          </div>
        </div>
        <div>
          <AssetPicker
            selectedAssets={selectedAssets}
            onChange={setSelectedAssets}
            maxAssets={8}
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

      {/* Interactive Controls */}
      <div className="glass-card p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm text-gray-400">Lump Sum (₹)</label>
            <NumericInput
              value={lumpSum}
              onChange={setLumpSum}
              step={10000}
              className="w-28"
              focusColor="border-cyan-400"
            />
          </div>
          <input
            type="range"
            min="0"
            max="10000000"
            step="50000"
            value={lumpSum}
            onChange={(e) => setLumpSum(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm text-gray-400">Monthly SIP (₹)</label>
            <NumericInput
              value={sip}
              onChange={setSip}
              step={1000}
              className="w-28"
              focusColor="border-emerald-400"
            />
          </div>
          <input
            type="range"
            min="0"
            max="500000"
            step="1000"
            value={sip}
            onChange={(e) => setSip(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </div>

        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm text-gray-400">Annual Step-up (%)</label>
            <NumericInput
              value={stepUpPct}
              onChange={setStepUpPct}
              step={1}
              className="w-20"
              focusColor="border-amber-400"
            />
          </div>
          <input
            type="range"
            min="0"
            max="50"
            step="1"
            value={stepUpPct}
            onChange={(e) => setStepUpPct(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm text-gray-400">Time Period (Yrs)</label>
            <NumericInput
              value={projectionYears}
              onChange={setProjectionYears}
              step={1}
              className="w-20"
              focusColor="border-violet-400"
            />
          </div>
          <input
            type="range"
            min="5"
            max="40"
            step="1"
            value={projectionYears}
            onChange={(e) => setProjectionYears(Number(e.target.value))}
            className="w-full accent-violet-400"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 items-center">
        <span className="text-sm text-gray-400">Toggle Scenarios:</span>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showExpected}
            onChange={(e) => setShowExpected(e.target.checked)}
            className="accent-[#2ecc71]"
          />{" "}
          Expected
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showAverage}
            onChange={(e) => setShowAverage(e.target.checked)}
            className="accent-[#3498db]"
          />{" "}
          Average
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showPessimistic}
            onChange={(e) => setShowPessimistic(e.target.checked)}
            className="accent-[#f39c12]"
          />{" "}
          Pessimistic
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showBlackSwan}
            onChange={(e) => setShowBlackSwan(e.target.checked)}
            className="accent-[#e74c3c]"
          />{" "}
          Black Swan
        </label>
      </div>

      {isLoading ? (
        <div className="p-20 flex flex-col items-center justify-center text-center text-cyan-400 glass-card rounded-xl">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p>Calculating projections...</p>
        </div>
      ) : isError ? (
        <div className="p-10 flex flex-col items-center justify-center text-center text-red-400 glass-card rounded-xl border border-red-500/20">
          <p className="mb-4">
            Failed to fetch analysis metrics. Please try again.
          </p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/40 text-red-400 rounded transition-colors border border-red-500/30"
          >
            Retry Analysis
          </button>
        </div>
      ) : !data?.assets || data.assets.length === 0 ? (
        <div className="p-10 flex flex-col items-center justify-center text-center text-gray-400 glass-card rounded-xl">
          <p className="mb-4">No data available for the selected assets.</p>
          <Link
            to="/settings"
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded transition-colors"
          >
            Go to Settings
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold mb-6">
              LUMP SUM Projection ({projectionYears} Years)
            </h3>
            <div className="w-full h-[450px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={lumpSumData}
                  margin={{ top: 20, right: 10, left: 20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.05)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="#6b7280"
                    height={120}
                    tick={<CustomXAxisTick />}
                    tickLine={false}
                    axisLine={{ stroke: "#374151" }}
                    interval={0}
                  />
                  <YAxis
                    stroke="#6b7280"
                    tickFormatter={formatCurrency}
                    width={80}
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    contentStyle={{
                      backgroundColor: "rgba(15, 15, 20, 0.95)",
                      backdropFilter: "blur(8px)",
                      borderColor: "rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      color: "#fff",
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                    }}
                    itemStyle={{ fontWeight: 600 }}
                    formatter={(value: any) => [
                      `₹${parseFloat(value).toLocaleString()}`,
                      undefined,
                    ]}
                  />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: "13px", paddingTop: "10px" }}
                  />
                  {showExpected && (
                    <Bar
                      dataKey="Expected"
                      name="Expected"
                      fill="#2ecc71"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {showAverage && (
                    <Bar
                      dataKey="Average"
                      name="Average"
                      fill="#3498db"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {showPessimistic && (
                    <Bar
                      dataKey="Pessimistic"
                      name="Pessimistic"
                      fill="#f39c12"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {showBlackSwan && (
                    <Bar
                      dataKey="BlackSwan"
                      name="Black Swan"
                      fill="#e74c3c"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-lg font-semibold mb-6">
              STEP-UP SIP Projection ({projectionYears} Years)
            </h3>
            <div className="w-full h-[450px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sipData}
                  margin={{ top: 20, right: 10, left: 20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.05)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    stroke="#6b7280"
                    height={120}
                    tick={<CustomXAxisTick />}
                    tickLine={false}
                    axisLine={{ stroke: "#374151" }}
                    interval={0}
                  />
                  <YAxis
                    stroke="#6b7280"
                    tickFormatter={formatCurrency}
                    width={80}
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    contentStyle={{
                      backgroundColor: "rgba(15, 15, 20, 0.95)",
                      backdropFilter: "blur(8px)",
                      borderColor: "rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                      color: "#fff",
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.5)",
                    }}
                    itemStyle={{ fontWeight: 600 }}
                    formatter={(value: any) => [
                      `₹${parseFloat(value).toLocaleString()}`,
                      undefined,
                    ]}
                  />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: "13px", paddingTop: "10px" }}
                  />
                  {showExpected && (
                    <Bar
                      dataKey="Expected"
                      name="Expected"
                      fill="#2ecc71"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {showAverage && (
                    <Bar
                      dataKey="Average"
                      name="Average"
                      fill="#3498db"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {showPessimistic && (
                    <Bar
                      dataKey="Pessimistic"
                      name="Pessimistic"
                      fill="#f39c12"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {showBlackSwan && (
                    <Bar
                      dataKey="BlackSwan"
                      name="Black Swan"
                      fill="#e74c3c"
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <div className="glass-card p-6 bg-blue-900/10 border-blue-500/20">
        <h4 className="text-lg font-bold text-blue-400 mb-2">
          Glossary & Disclaimers
        </h4>
        <ul className="list-disc list-inside space-y-2 text-sm text-gray-300">
          <li>
            <strong className="text-white">Expected:</strong> Compounded at the
            exact point-to-point CAGR. Shows what a long-term holder actually
            earned.
          </li>
          <li>
            <strong className="text-white">Average:</strong> Compounded at the
            average of every possible 6-month window. Shows the true behavioral
            momentum of the fund.
          </li>
          <li>
            <strong className="text-white">Pessimistic:</strong> Subtracts
            volatility to simulate a chronically underperforming, 1-sigma
            bearish market.
          </li>
          <li>
            <strong className="text-white">Black Swan:</strong> Applies the
            asset's worst historical crash to the final Expected corpus,
            simulating a catastrophic crash right before withdrawal.
          </li>
        </ul>
      </div>
    </div>
  );
}
