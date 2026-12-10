import { useState, useRef, useEffect } from "react";
import { Search, X, Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "../../api/client";
import { getAssetColor } from "../../utils/colors";

interface Asset {
  id: string;
  name: string;
  display_name?: string;
  asset_type?: string;
  type?: string;
  isHidden?: boolean;
}

interface AssetPickerProps {
  selectedAssets: Asset[];
  onChange: (assets: Asset[]) => void;
  maxAssets?: number;
  colorContextAssets?: Asset[];
}

export default function AssetPicker({
  selectedAssets,
  onChange,
  maxAssets = 5,
  colorContextAssets,
}: AssetPickerProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: assets = [], isLoading } = useQuery<any[]>({
    queryKey: ["assets", query],
    queryFn: () =>
      fetchApi<any[]>(query ? `/assets?q=${query}` : "/assets").catch(() => []),
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleAsset = (asset: any) => {
    const formattedAsset = {
      id: String(asset.id),
      name: asset.display_name || asset.name,
      type: asset.asset_type || asset.type || "UNKNOWN",
      isHidden: false,
    };

    const isSelected = selectedAssets.some(
      (a) => String(a.id) === formattedAsset.id,
    );
    if (isSelected) {
      onChange(
        selectedAssets.filter((a) => String(a.id) !== formattedAsset.id),
      );
    } else if (selectedAssets.length < maxAssets) {
      onChange([...selectedAssets, formattedAsset]);
    }
  };

  const removeAsset = (id: string | number) => {
    onChange(selectedAssets.filter((a) => String(a.id) !== String(id)));
  };

  const toggleHidden = (id: string | number) => {
    onChange(
      selectedAssets.map((a) =>
        String(a.id) === String(id) ? { ...a, isHidden: !a.isHidden } : a,
      ),
    );
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="flex flex-wrap gap-2 mb-2">
        {selectedAssets.map((asset, idx) => {
          const context = colorContextAssets || selectedAssets;
          // If using an external context (like for the benchmark picker), don't pass local idx as fallback.
          // This forces the color utility to use the hash fallback if the asset isn't in the primary context.
          const fallback = colorContextAssets ? undefined : idx;
          const assetColor = getAssetColor(
            asset.name || asset.display_name || "",
            context,
            fallback,
          );
          // Append hex opacity: 26 = 15%, 4D = 30%
          const bgStyle = asset.isHidden
            ? {}
            : {
                backgroundColor: assetColor + "26",
                borderColor: assetColor + "4D",
                color: assetColor,
              };

          return (
            <div
              key={asset.id}
              onClick={() => toggleHidden(asset.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border cursor-pointer transition-colors ${
                asset.isHidden
                  ? "bg-transparent border-gray-700 text-gray-500"
                  : "hover:opacity-80"
              }`}
              style={bgStyle}
            >
              <span
                className={`font-medium ${asset.isHidden ? "line-through opacity-50" : ""}`}
              >
                {asset.name || asset.display_name}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeAsset(asset.id);
                }}
                className={`ml-1 transition-colors p-0.5 rounded-full ${asset.isHidden ? "text-gray-500 hover:text-red-400 hover:bg-white/10" : "opacity-70 hover:opacity-100 hover:bg-black/20"}`}
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          size={16}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={`Search assets (max ${maxAssets})...`}
          className="w-full bg-black/40 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-cyan-400 transition-colors"
        />
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-[#1a1a20] border border-white/10 rounded-lg shadow-xl overflow-hidden z-50 max-h-64 overflow-y-auto">
          {isLoading ? (
            <div className="px-4 py-3 text-sm text-gray-500 text-center">
              Loading assets...
            </div>
          ) : assets.length > 0 ? (
            assets.map((asset: any) => {
              const strId = String(asset.id);
              const isSelected = selectedAssets.some(
                (a) => String(a.id) === strId,
              );
              const isDisabled =
                !isSelected && selectedAssets.length >= maxAssets;
              return (
                <button
                  key={asset.id}
                  disabled={isDisabled}
                  onClick={() => toggleAsset(asset)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                    isDisabled
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:bg-white/5"
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-white">
                      {asset.display_name || asset.name}
                    </div>
                    <div className="text-xs text-gray-500">
                      {asset.asset_type || asset.type}
                    </div>
                  </div>
                  {isSelected && <Check size={16} className="text-cyan-400" />}
                </button>
              );
            })
          ) : (
            <div className="px-4 py-3 text-sm text-gray-500 text-center">
              No assets found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
