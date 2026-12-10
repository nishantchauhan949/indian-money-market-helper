import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { fetchApi } from "../api/client";
import {
  AlertTriangle,
  DownloadCloud,
  Trash2,
  Loader2,
  Database,
  RefreshCw,
  Layers,
  RotateCcw,
  CheckSquare,
  Square,
  Search,
} from "lucide-react";

interface Asset {
  id: number;
  identifier: string;
  asset_type: "MUTUAL_FUND" | "STOCK" | "INDEX" | "ETF";
  display_name: string;
  fund_house?: string;
  scheme_category?: string;
  scheme_type?: string;
  data_start_date?: string;
  data_end_date?: string;
  last_fetched_at?: string;
}

export default function SettingsPage() {
  const [isPolling, setIsPolling] = useState(false);
  const [isPollingScreener, setIsPollingScreener] = useState(false);

  // Selective refetch state
  const [selectedAssetIds, setSelectedAssetIds] = useState<number[]>([]);
  const [assetSearch, setAssetSearch] = useState("");
  const [assetTypeFilter, setAssetTypeFilter] = useState<
    "ALL" | "MUTUAL_FUND" | "STOCK" | "INDEX" | "ETF"
  >("ALL");

  // Fetch all tracked assets
  const { data: trackedAssets = [], refetch: refetchAssets } = useQuery<
    Asset[]
  >({
    queryKey: ["tracked-assets"],
    queryFn: () => fetchApi("/assets"),
  });

  // Poll for sync status when a task is running
  const { data: syncStatus, refetch } = useQuery({
    queryKey: ["sync-status"],
    queryFn: () =>
      fetchApi<{
        status: string;
        message: string;
        fetched_assets: number;
        total_assets: number;
        eta_seconds: number;
      }>("/settings/sync-status").catch(() => ({
        status: "IDLE",
        message: "No task running",
        fetched_assets: 0,
        total_assets: 0,
        eta_seconds: 0,
      })),
    refetchInterval: isPolling ? 2000 : false,
  });

  const { data: screenerSyncStatus, refetch: refetchScreenerSync } = useQuery({
    queryKey: ["screener-sync-status"],
    queryFn: () =>
      fetchApi<{
        status: string;
        message: string;
        target: string;
        count: number;
      }>("/screener/sync-status").catch(() => ({
        status: "IDLE",
        message: "",
        target: "",
        count: 0,
      })),
    refetchInterval: isPollingScreener ? 2000 : false,
  });

  // Watch for status changes to turn off polling & refetch asset date ranges when done
  useEffect(() => {
    if (syncStatus?.status === "RUNNING") {
      setIsPolling(true);
    } else if (
      syncStatus?.status === "DONE" ||
      syncStatus?.status === "ERROR" ||
      syncStatus?.status === "IDLE"
    ) {
      setIsPolling(false);
      if (syncStatus?.status === "DONE") {
        refetchAssets();
      }
    }
  }, [syncStatus, refetchAssets]);

  useEffect(() => {
    if (screenerSyncStatus?.status === "RUNNING") {
      setIsPollingScreener(true);
    } else if (
      screenerSyncStatus?.status === "DONE" ||
      screenerSyncStatus?.status === "ERROR" ||
      screenerSyncStatus?.status === "IDLE"
    ) {
      setIsPollingScreener(false);
    }
  }, [screenerSyncStatus]);

  const fetchMutation = useMutation({
    mutationFn: () => fetchApi("/settings/fetch", { method: "POST" }),
    onSuccess: () => {
      setIsPolling(true);
      refetch();
    },
  });

  const clearAndFetchMutation = useMutation({
    mutationFn: () => fetchApi("/settings/clear-and-fetch", { method: "POST" }),
    onSuccess: () => {
      setIsPolling(true);
      refetch();
    },
  });

  const refetchSpecificMutation = useMutation({
    mutationFn: (assetIds: number[]) =>
      fetchApi("/settings/refetch-assets", {
        method: "POST",
        body: JSON.stringify({ asset_ids: assetIds }),
      }),
    onSuccess: () => {
      setIsPolling(true);
      refetch();
    },
  });

  const clearCacheMutation = useMutation({
    mutationFn: () => fetchApi("/settings/cache/clear", { method: "POST" }),
    onSuccess: () => {
      alert(
        "Cache invalidated successfully. Next dashboard load will fetch fresh data from the local database.",
      );
    },
  });

  const syncScreenerMutation = useMutation({
    mutationFn: () => fetchApi("/screener/sync?type=all", { method: "POST" }),
    onSuccess: () => {
      setIsPollingScreener(true);
      refetchScreenerSync();
    },
  });

  const isRunning =
    syncStatus?.status === "RUNNING" ||
    fetchMutation.isPending ||
    clearAndFetchMutation.isPending ||
    refetchSpecificMutation.isPending;
  const isScreenerSyncing =
    isPollingScreener ||
    screenerSyncStatus?.status === "RUNNING" ||
    syncScreenerMutation.isPending;

  // Filter tracked assets based on search & category
  const filteredAssets = useMemo(() => {
    return trackedAssets.filter((a) => {
      const matchesType =
        assetTypeFilter === "ALL" || a.asset_type === assetTypeFilter;
      const q = assetSearch.toLowerCase();
      const matchesSearch =
        !q ||
        a.display_name.toLowerCase().includes(q) ||
        a.identifier.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [trackedAssets, assetTypeFilter, assetSearch]);

  const toggleSelectAsset = (id: number) => {
    setSelectedAssetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredAssets.map((a) => a.id);
    const allSelected = filteredIds.every((id) =>
      selectedAssetIds.includes(id),
    );
    if (allSelected) {
      setSelectedAssetIds((prev) =>
        prev.filter((id) => !filteredIds.includes(id)),
      );
    } else {
      setSelectedAssetIds((prev) =>
        Array.from(new Set([...prev, ...filteredIds])),
      );
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold flex items-center gap-2 text-white">
          <Database className="text-gray-400" /> System Settings
        </h2>
        <p className="text-gray-400 text-sm">
          Manage data synchronization and system maintenance.
        </p>
      </div>

      {/* Sync Status Card */}
      <div className="glass-card p-6 border-cyan-500/20">
        <h3 className="text-lg font-semibold mb-4 text-cyan-400">
          Data Synchronization Status
        </h3>
        <div className="flex items-center gap-4">
          {isRunning ? (
            <Loader2 className="animate-spin text-cyan-400" size={24} />
          ) : (
            <div
              className={`w-3 h-3 rounded-full ${syncStatus?.status === "ERROR" ? "bg-red-500" : "bg-green-500"}`}
            />
          )}
          <div className="flex-1">
            <p className="font-medium text-white">
              {syncStatus?.message || "System is idle"}
            </p>
            {syncStatus?.total_assets ? (
              <p className="text-sm text-gray-400 mt-1">
                Progress: {syncStatus?.fetched_assets} /{" "}
                {syncStatus?.total_assets} assets processed
                {syncStatus?.eta_seconds
                  ? ` (ETA: ~${Math.round(syncStatus.eta_seconds)}s)`
                  : ""}
              </p>
            ) : null}
          </div>
        </div>

        {isRunning && syncStatus?.total_assets ? (
          <div className="w-full bg-gray-800 rounded-full h-2 mt-4 overflow-hidden">
            <div
              className="bg-cyan-500 h-2 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round((syncStatus.fetched_assets / syncStatus.total_assets) * 100))}%`,
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Selective Asset Data Refetch Card (Option A & Option B) */}
      <div className="glass-card p-6 border-cyan-500/20 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <RotateCcw className="text-cyan-400" size={20} />
              Selective Asset Data Refetch
            </h3>
            <p className="text-sm text-gray-400 mt-1">
              Select specific assets to wipe and refetch from inception without
              disturbing the rest of your portfolio.
            </p>
          </div>
          <button
            onClick={() => refetchSpecificMutation.mutate(selectedAssetIds)}
            disabled={isRunning || selectedAssetIds.length === 0}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap font-medium"
          >
            <RotateCcw
              size={18}
              className={
                refetchSpecificMutation.isPending ? "animate-spin" : ""
              }
            />
            {refetchSpecificMutation.isPending
              ? "Refetching..."
              : `Refetch Selected (${selectedAssetIds.length})`}
          </button>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative flex-1 w-full">
            <Search
              className="absolute left-3 top-2.5 text-gray-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Search tracked assets..."
              value={assetSearch}
              onChange={(e) => setAssetSearch(e.target.value)}
              className="w-full bg-[#1a1a24] border border-white/10 rounded-lg py-2 pl-9 pr-4 text-sm text-white focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {(["ALL", "MUTUAL_FUND", "STOCK", "INDEX", "ETF"] as const).map(
              (type) => (
                <button
                  key={type}
                  onClick={() => setAssetTypeFilter(type)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    assetTypeFilter === type
                      ? "bg-cyan-600 text-white"
                      : "bg-white/5 text-gray-400 hover:text-white"
                  }`}
                >
                  {type === "MUTUAL_FUND" ? "MFs" : type}
                </button>
              ),
            )}
            <button
              onClick={toggleSelectAllFiltered}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white whitespace-nowrap flex items-center gap-1"
            >
              <CheckSquare size={14} />
              Select Filtered
            </button>
          </div>
        </div>

        {/* Asset List */}
        <div className="max-h-64 overflow-y-auto divide-y divide-white/5 border border-white/10 rounded-lg bg-black/20">
          {filteredAssets.length === 0 ? (
            <div className="p-4 text-center text-sm text-gray-500">
              No tracked assets match your filter.
            </div>
          ) : (
            filteredAssets.map((asset) => {
              const isSelected = selectedAssetIds.includes(asset.id);
              return (
                <div
                  key={asset.id}
                  className="flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-sm"
                >
                  <div
                    onClick={() => toggleSelectAsset(asset.id)}
                    className="flex items-center gap-3 cursor-pointer flex-1 min-w-0 pr-4"
                  >
                    {isSelected ? (
                      <CheckSquare
                        className="text-cyan-400 shrink-0"
                        size={18}
                      />
                    ) : (
                      <Square className="text-gray-500 shrink-0" size={18} />
                    )}
                    <div className="truncate">
                      <div className="font-medium text-white truncate">
                        {asset.display_name}
                      </div>
                      <div className="text-xs text-gray-500 font-mono">
                        {asset.identifier} • {asset.asset_type}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-gray-400 bg-white/5 px-2 py-1 rounded border border-white/5">
                      {asset.data_start_date && asset.data_end_date
                        ? `${asset.data_start_date} → ${asset.data_end_date}`
                        : "No Data"}
                    </span>
                    {/* Option B: Direct 1-Click Refetch Icon Button */}
                    <button
                      onClick={() => refetchSpecificMutation.mutate([asset.id])}
                      disabled={isRunning}
                      className="p-1.5 rounded bg-white/5 hover:bg-cyan-500/20 text-gray-400 hover:text-cyan-400 border border-white/5 transition-colors disabled:opacity-50"
                      title={`Refetch data for ${asset.display_name} only`}
                    >
                      <RotateCcw size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Screener Sync Management Card */}
      <div className="glass-card p-6 border-cyan-500/20 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Layers className="text-cyan-400" size={20} />
              Screener Discovery Data Synchronization
            </h3>
            <p className="text-sm text-gray-400 mt-1">
              Refreshes the static master discovery lists for MFs, Stocks,
              Indices, and ETFs from nselib and AMFI into the local SQLite
              database.
            </p>
          </div>
          <button
            onClick={() => syncScreenerMutation.mutate()}
            disabled={isScreenerSyncing}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap font-medium"
          >
            <RefreshCw
              size={18}
              className={isScreenerSyncing ? "animate-spin" : ""}
            />
            {isScreenerSyncing
              ? "Syncing Screeners..."
              : "Sync All Screener Data"}
          </button>
        </div>

        {screenerSyncStatus?.message && (
          <div className="bg-white/5 border border-white/10 p-3 rounded-lg text-sm text-gray-300">
            {screenerSyncStatus.message}
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="glass-card border-red-500/20 p-6 mt-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-red-500/50" />
        <h3 className="text-lg font-semibold mb-4 text-red-400 flex items-center gap-2">
          <AlertTriangle /> Danger Zone
        </h3>

        <div className="space-y-6">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between p-4 bg-red-500/5 rounded-lg border border-red-500/10">
            <div className="max-w-xl">
              <h4 className="font-medium text-white">Incremental Data Fetch</h4>
              <p className="text-sm text-gray-400 mt-1">
                Downloads missing historical price data for all tracked assets.
                Use this to backfill new assets or catch up on missing days
                without deleting existing records.
              </p>
            </div>
            <button
              onClick={() => fetchMutation.mutate()}
              disabled={isRunning}
              className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <DownloadCloud size={18} />
              Fetch Missing Data
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between p-4 bg-gray-800/40 rounded-lg border border-gray-700/50">
            <div className="max-w-xl">
              <h4 className="font-medium text-white">
                Invalidate Application Cache
              </h4>
              <p className="text-sm text-gray-400 mt-1">
                Clears all in-memory caching for analysis charts and screener
                data. Does <strong>not</strong> delete any database records. Use
                this if your charts appear stuck or stale.
              </p>
            </div>
            <button
              onClick={() => clearCacheMutation.mutate()}
              disabled={clearCacheMutation.isPending}
              className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <RefreshCw
                size={18}
                className={clearCacheMutation.isPending ? "animate-spin" : ""}
              />
              {clearCacheMutation.isPending
                ? "Invalidating..."
                : "Invalidate Cache"}
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between p-4 bg-red-500/5 rounded-lg border border-red-500/10">
            <div className="max-w-xl">
              <h4 className="font-medium text-red-300">
                Nuke Data & Refetch Everything
              </h4>
              <p className="text-sm text-gray-400 mt-1">
                <strong className="text-red-400">Destructive Action:</strong>{" "}
                Deletes ALL historical price and corporate action data for every
                asset, then fetches it all from scratch.
                <br />
                <em>
                  Note: Does not delete User Watchlists or Asset Definitions.
                  However, this process takes a long time and may trigger API
                  rate limits.
                </em>
              </p>
            </div>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Are you absolutely sure? This will wipe all historical prices and take a long time to refetch!",
                  )
                ) {
                  clearAndFetchMutation.mutate();
                }
              }}
              disabled={isRunning}
              className="px-4 py-2 bg-red-900/50 hover:bg-red-800 text-red-100 border border-red-500/30 rounded-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Trash2 size={18} />
              Clear & Refetch
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
