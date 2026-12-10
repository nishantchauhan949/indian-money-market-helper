import { ChevronUp, ChevronDown } from "lucide-react";

interface NumericInputProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  focusColor?: string;
}

export default function NumericInput({
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  className = "",
  focusColor = "border-cyan-400",
}: NumericInputProps) {
  const increment = () => {
    const next = value + step;
    if (next <= max) onChange(next);
  };

  const decrement = () => {
    const next = value - step;
    if (next >= min) onChange(next);
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <input
        type="number"
        value={value}
        onChange={(e) => {
          let val = Number(e.target.value);
          onChange(val);
        }}
        onBlur={() => {
          let val = value;
          if (val > max) val = max;
          if (val < min) val = min;
          onChange(val);
        }}
        className={`bg-transparent border-b border-gray-600 text-sm text-white font-medium w-full text-right outline-none focus:border-b-2 transition-colors ${focusColor}`}
      />
      <div className="flex flex-col border border-gray-700 rounded overflow-hidden h-7">
        <button
          onClick={increment}
          disabled={value >= max}
          className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white disabled:opacity-50 flex items-center justify-center px-1"
        >
          <ChevronUp size={12} />
        </button>
        <button
          onClick={decrement}
          disabled={value <= min}
          className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white disabled:opacity-50 flex items-center justify-center px-1 border-t border-gray-700"
        >
          <ChevronDown size={12} />
        </button>
      </div>
    </div>
  );
}
