import { BaseScreenerView } from "../components/BaseScreenerView";
import type {
  ScreenerColumn,
  ScreenerFilter,
} from "../components/BaseScreenerView";

interface ETFRecord {
  id: number;
  symbol: string;
  name: string;
  fundHouse: string | null;
  underlyingIndex: string | null;
  returns1Y: number | null;
  returns3Y: number | null;
  returns5Y: number | null;
}

const columns: ScreenerColumn<ETFRecord>[] = [
  {
    header: "Symbol",
    accessorKey: "symbol",
    render: (item) => (
      <span className="font-bold text-cyan-400">{item.symbol}</span>
    ),
  },
  {
    header: "ETF Name / Description",
    accessorKey: "name",
    render: (item) => (
      <span className="font-medium text-white">{item.name}</span>
    ),
  },
  {
    header: "Fund House / Issuer",
    accessorKey: "fundHouse",
    render: (item) => (
      <span className="text-gray-300 font-medium">
        {item.fundHouse || "N/A"}
      </span>
    ),
  },
  {
    header: "Underlying Asset / Index",
    accessorKey: "underlyingIndex",
    render: (item) => (
      <span className="px-2.5 py-1 rounded-full text-xs bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 whitespace-nowrap">
        {item.underlyingIndex || "Multi-Asset / Benchmark"}
      </span>
    ),
  },
  {
    header: "1Y Return",
    align: "right",
    render: (item) => (
      <span
        className={
          item.returns1Y !== null
            ? "text-emerald-400 font-medium"
            : "text-gray-500"
        }
      >
        {item.returns1Y !== null ? `${item.returns1Y.toFixed(2)}%` : "N/A"}
      </span>
    ),
  },
  {
    header: "3Y Return",
    align: "right",
    render: (item) => (
      <span
        className={
          item.returns3Y !== null
            ? "text-emerald-400 font-medium"
            : "text-gray-500"
        }
      >
        {item.returns3Y !== null ? `${item.returns3Y.toFixed(2)}%` : "N/A"}
      </span>
    ),
  },
  {
    header: "5Y Return",
    align: "right",
    render: (item) => (
      <span
        className={
          item.returns5Y !== null
            ? "text-emerald-400 font-medium"
            : "text-gray-500"
        }
      >
        {item.returns5Y !== null ? `${item.returns5Y.toFixed(2)}%` : "N/A"}
      </span>
    ),
  },
];

const filters: ScreenerFilter[] = [
  {
    key: "fundHouse",
    label: "All Fund Houses",
    options: [
      { label: "Nippon India", value: "Nippon India" },
      { label: "ICICI Prudential", value: "ICICI" },
      { label: "SBI", value: "SBI" },
      { label: "HDFC", value: "HDFC" },
      { label: "Axis", value: "Axis" },
      { label: "Kotak", value: "Kotak" },
      { label: "Aditya Birla Sun Life", value: "Aditya Birla" },
      { label: "Mirae Asset", value: "Mirae" },
      { label: "DSP", value: "DSP" },
      { label: "Edelweiss", value: "Edelweiss" },
      { label: "UTI", value: "UTI" },
    ],
  },
  {
    key: "underlyingIndex",
    label: "All Underlying Assets",
    options: [
      { label: "NIFTY 50", value: "NIFTY 50" },
      { label: "NIFTY BANK", value: "NIFTY BANK" },
      { label: "GOLD", value: "GOLD" },
      { label: "SILVER", value: "SILVER" },
      { label: "NIFTY IT", value: "NIFTY IT" },
    ],
  },
];

export default function ETFScreener() {
  return (
    <BaseScreenerView<ETFRecord>
      title="ETF Screener"
      subtitle="Discover and filter Exchange Traded Funds (ETFs) tracking indices and commodities."
      statePrefix="etf_screener"
      endpoint="/screener/etfs"
      columns={columns}
      filters={filters}
      assetType="ETF"
      getAssetIdentifier={(item) => item.symbol}
      getAssetName={(item) => item.name}
      getAssetSubtext={(item) => `${item.symbol} • ${item.fundHouse || "ETF"}`}
    />
  );
}
