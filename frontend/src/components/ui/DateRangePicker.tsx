// import { useSearchParams } from 'react-router-dom';

const PRESETS = [
  { label: "1M", days: 30 },
  { label: "6M", days: 180 },
  { label: "1Y", days: 365 },
  { label: "3Y", days: 365 * 3 },
  { label: "5Y", days: 365 * 5 },
  { label: "10Y", days: 365 * 10 },
  { label: "Max", days: null },
];

import { useDateRange } from "../../hooks/useDateRange";

export default function DateRangePicker() {
  const [currentRange, setRange] = useDateRange();

  const handleSelect = (label: string) => {
    setRange(label);
  };

  return (
    <div className="flex bg-black/40 rounded-lg p-1 border border-white/10">
      {PRESETS.map((preset) => (
        <button
          key={preset.label}
          onClick={() => handleSelect(preset.label)}
          className={`px-3 py-1 text-sm rounded-md transition-colors ${
            currentRange === preset.label
              ? "bg-cyan-500/20 text-cyan-400 font-medium"
              : "text-gray-400 hover:text-white hover:bg-white/5"
          }`}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
