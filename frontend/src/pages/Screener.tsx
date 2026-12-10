import { BaseScreenerView } from "../components/BaseScreenerView";
import type {
  ScreenerColumn,
  ScreenerFilter,
} from "../components/BaseScreenerView";

interface MFRecord {
  id: number;
  identifier: string;
  name: string;
  fundHouse: string;
  category: string;
  schemeType: string;
  returns1Y: number | null;
  returns3Y: number | null;
  returns5Y: number | null;
}

const columns: ScreenerColumn<MFRecord>[] = [
  {
    header: "Scheme Name",
    accessorKey: "name",
    render: (item) => (
      <span className="font-medium text-white">{item.name}</span>
    ),
  },
  {
    header: "Fund House",
    accessorKey: "fundHouse",
    render: (item) => <span className="text-gray-400">{item.fundHouse}</span>,
  },
  {
    header: "Category",
    accessorKey: "category",
    render: (item) => (
      <span className="px-2.5 py-1 rounded-full text-xs bg-white/10 text-gray-300 whitespace-nowrap">
        {item.category}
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
      { label: "HDFC AMC", value: "HDFC" },
      { label: "ICICI Prudential AMC", value: "ICICI" },
      { label: "SBI Funds Management", value: "SBI" },
      { label: "PPFAS AMC", value: "Parag Parikh" },
      { label: "Nippon Life India AMC", value: "Nippon India" },
      { label: "Edelweiss Mutual Fund", value: "Edelweiss" },
      { label: "Aditya Birla Sun Life", value: "Aditya Birla" },
      { label: "Kotak Mahindra AMC", value: "Kotak" },
      { label: "UTI Mutual Fund", value: "UTI" },
      { label: "Axis Mutual Fund", value: "Axis" },
    ],
  },
  {
    key: "category",
    label: "All Categories",
    options: [
      { label: "Large Cap", value: "Large Cap" },
      { label: "Mid Cap", value: "Mid Cap" },
      { label: "Small Cap", value: "Small Cap" },
      { label: "Flexi Cap", value: "Flexi Cap" },
      { label: "Multi Cap", value: "Multi Cap" },
      { label: "Large & Mid Cap", value: "Large & Mid Cap" },
      { label: "ELSS Tax Saver", value: "ELSS" },
      { label: "Index Fund", value: "Index Fund" },
      { label: "Liquid Fund", value: "Liquid" },
      { label: "Arbitrage Fund", value: "Arbitrage" },
    ],
  },
];

export default function Screener() {
  return (
    <BaseScreenerView<MFRecord>
      title="Mutual Fund Screener"
      subtitle="Discover and filter mutual funds based on performance, category, and fund house."
      statePrefix="mf_screener"
      endpoint="/screener/mf"
      columns={columns}
      filters={filters}
      assetType="MUTUAL_FUND"
      getAssetIdentifier={(item) => item.identifier}
      getAssetName={(item) => item.name}
      getAssetSubtext={(item) => `${item.fundHouse} • ${item.category}`}
      createAssetPayload={(item) => ({
        fund_house: item.fundHouse,
        scheme_category: item.category,
        scheme_type: item.schemeType,
      })}
    />
  );
}
