import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchApi } from "../api/client";
import { useSelectedAssets } from "./useSelectedAssets";

export function useActiveWatchlist() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryWatchlistId = searchParams.get("watchlist");

  const [, setSelectedAssets] = useSelectedAssets();

  // State from local storage (fallback if no query param)
  const [activeId, setActiveId] = useState<string | null>(() => {
    return localStorage.getItem("activeWatchlistId");
  });

  // Track if we need to forcefully apply the watchlist data once it loads
  const [needsApply, setNeedsApply] = useState(false);

  // Sync query param -> local storage & state
  useEffect(() => {
    if (queryWatchlistId) {
      localStorage.setItem("activeWatchlistId", queryWatchlistId);
      setActiveId(queryWatchlistId);
      setNeedsApply(true); // Force override when data arrives

      // Clean up URL after grabbing it
      searchParams.delete("watchlist");
      setSearchParams(searchParams, { replace: true });
    }
  }, [queryWatchlistId, searchParams, setSearchParams]);

  const { data: watchlistData, isLoading } = useQuery<any>({
    queryKey: ["watchlist", activeId],
    queryFn: () => fetchApi<any>(`/watchlists/${activeId}`),
    enabled: !!activeId,
  });

  useEffect(() => {
    if (needsApply && watchlistData) {
      if (watchlistData.items && watchlistData.items.length > 0) {
        setSelectedAssets(
          watchlistData.items.map((item: any) => ({
            id: String(item.asset.id),
            name: item.asset.display_name,
            type: item.asset.asset_type,
          })),
        );
      } else {
        setSelectedAssets([]);
      }
      setNeedsApply(false);
    }
  }, [needsApply, watchlistData, setSelectedAssets]);

  const clearActiveWatchlist = () => {
    localStorage.removeItem("activeWatchlistId");
    setActiveId(null);
    setSelectedAssets([]);
  };

  const watchlistBenchmark = watchlistData?.items?.find(
    (item: any) => item.is_benchmark,
  )?.asset;
  const formattedBenchmark = watchlistBenchmark
    ? {
        id: String(watchlistBenchmark.id),
        name: watchlistBenchmark.display_name,
        type: watchlistBenchmark.asset_type,
      }
    : null;

  return {
    activeId,
    watchlistData,
    isLoading,
    clearActiveWatchlist,
    watchlistBenchmark: formattedBenchmark,
  };
}
