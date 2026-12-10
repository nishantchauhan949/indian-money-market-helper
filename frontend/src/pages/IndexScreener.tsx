import { BaseScreenerView } from "../components/BaseScreenerView";
import type { ScreenerColumn } from "../components/BaseScreenerView";

interface IndexRecord {
  id: number;
  symbol: string;
  name: string;
  returns1Y: number | null;
  returns3Y: number | null;
  returns5Y: number | null;
}

const columns: ScreenerColumn<IndexRecord>[] = [
  {
    header: "Index Symbol / Name",
    accessorKey: "name",
    render: (item) => (
      <div className="flex flex-col">
        <span className="font-bold text-cyan-400">{item.symbol}</span>
        <span className="text-xs text-gray-400">{item.name}</span>
      </div>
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

export default function IndexScreener() {
  return (
    <BaseScreenerView<IndexRecord>
      title="Index Screener"
      subtitle="Discover and track benchmark equity and sector indices."
      statePrefix="index_screener"
      endpoint="/screener/indices"
      columns={columns}
      assetType="INDEX"
      getAssetIdentifier={(item) => item.symbol}
      getAssetName={(item) => item.name}
      getAssetSubtext={(item) => item.symbol}
    />
  );
}
