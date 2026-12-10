import { BaseScreenerView } from "../components/BaseScreenerView";
import type {
  ScreenerColumn,
  ScreenerFilter,
} from "../components/BaseScreenerView";

interface StockRecord {
  id: number;
  symbol: string;
  name: string;
  isin: string | null;
  marketCapCategory: string;
  returns1Y: number | null;
  returns3Y: number | null;
  returns5Y: number | null;
}

const columns: ScreenerColumn<StockRecord>[] = [
  {
    header: "Symbol",
    accessorKey: "symbol",
    render: (item) => (
      <div className="flex flex-col">
        <span className="font-bold text-cyan-400">{item.symbol}</span>
        {item.isin && (
          <span className="text-[10px] text-gray-500">{item.isin}</span>
        )}
      </div>
    ),
  },
  {
    header: "Company Name",
    accessorKey: "name",
    render: (item) => (
      <span className="font-medium text-white">{item.name}</span>
    ),
  },
  {
    header: "Market Cap Category",
    accessorKey: "marketCapCategory",
    render: (item) => {
      const colorMap: Record<string, string> = {
        "Large Cap": "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
        "Mid Cap": "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
        "Small Cap": "bg-amber-500/20 text-amber-300 border-amber-500/30",
        "Micro Cap": "bg-purple-500/20 text-purple-300 border-purple-500/30",
      };
      const badgeStyle =
        colorMap[item.marketCapCategory] ||
        "bg-white/10 text-gray-300 border-white/10";
      return (
        <span
          className={`px-2.5 py-1 rounded-full text-xs border ${badgeStyle} whitespace-nowrap`}
        >
          {item.marketCapCategory}
        </span>
      );
    },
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
    key: "marketCapCategory",
    label: "All Market Caps",
    options: [
      { label: "Large Cap", value: "Large Cap" },
      { label: "Mid Cap", value: "Mid Cap" },
      { label: "Small Cap", value: "Small Cap" },
      { label: "Micro Cap", value: "Micro Cap" },
    ],
  },
];

export default function StockScreener() {
  return (
    <BaseScreenerView<StockRecord>
      title="Stock Screener"
      subtitle="Discover and filter listed Indian equities by symbol, company name, and market capitalization."
      statePrefix="stock_screener"
      endpoint="/screener/stocks"
      columns={columns}
      filters={filters}
      assetType="STOCK"
      getAssetIdentifier={(item) => item.symbol}
      getAssetName={(item) => item.name}
      getAssetSubtext={(item) => `${item.symbol} • ${item.marketCapCategory}`}
    />
  );
}
