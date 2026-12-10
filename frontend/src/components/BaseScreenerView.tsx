import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchApi } from "../api/client";
import {
  Search,
  Plus,
  X,
  Loader2,
  Play,
  Filter,
  RefreshCw,
} from "lucide-react";
import { useSelectedAssets } from "../hooks/useSelectedAssets";
import { useDualSyncState } from "../hooks/useDualSyncState";

export interface ScreenerColumn<T> {
  header: string;
  accessorKey?: keyof T;
  render?: (item: T) => React.ReactNode;
  align?: "left" | "center" | "right";
}

export interface ScreenerFilterOption {
  label: string;
  value: string;
}

export interface ScreenerFilter {
  key: string;
  label: string;
  options: ScreenerFilterOption[];
}

export interface BaseScreenerViewProps<T> {
  title: string;
  subtitle: string;
  statePrefix: string;
  endpoint: string;
  columns: ScreenerColumn<T>[];
  filters?: ScreenerFilter[];
  assetType: "MUTUAL_FUND" | "STOCK" | "INDEX" | "ETF";
  getAssetIdentifier: (item: T) => string;
  getAssetName: (item: T) => string;
  getAssetSubtext?: (item: T) => string;
  createAssetPayload?: (item: T) => Record<string, any>;
}

export function BaseScreenerView<T extends { id: number | string }>({
  title,
  subtitle,
  statePrefix,
  endpoint,
  columns,
  filters = [],
  assetType,
  getAssetIdentifier,
  getAssetName,
  getAssetSubtext,
  createAssetPayload,
}: BaseScreenerViewProps<T>) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useDualSyncState<string>(
    `${statePrefix}_search`,
    "",
  );
  const [page, setPage] = useDualSyncState<number>(
    `${statePrefix}_page`,
    1,
    String,
    (str) => parseInt(str, 10) || 1,
  );

  const [filterValues, setFilterValues] = useState<Record<string, string>>(
    () => {
      const initial: Record<string, string> = {};
      filters.forEach((f) => {
        const urlVal = new URLSearchParams(window.location.search).get(
          `${statePrefix}_${f.key}`,
        );
        const storageVal = localStorage.getItem(
          `mmh_dualsync_${statePrefix}_${f.key}`,
        );
        initial[f.key] = urlVal ?? storageVal ?? "";
      });
      return initial;
    },
  );

  const updateFilter = (key: string, val: string) => {
    setFilterValues((prev) => ({ ...prev, [key]: val }));
    localStorage.setItem(`mmh_dualsync_${statePrefix}_${key}`, val);
    setPage(1);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const queryParams = new URLSearchParams();
  if (search) queryParams.set("search", search);
  queryParams.set("page", page.toString());
  queryParams.set("limit", "50");

  filters.forEach((f) => {
    const val = filterValues[f.key];
    if (val) queryParams.set(f.key, val);
  });

  const queryUrl = `${endpoint}?${queryParams.toString()}`;

  const {
    data: results,
    isLoading,
    isError,
    refetch,
  } = useQuery<T[]>({
    queryKey: [statePrefix, search, page, filterValues],
    queryFn: () => fetchApi(queryUrl),
  });

  // Infer sync target from endpoint
  const syncTarget = endpoint.includes("/etfs")
    ? "etfs"
    : endpoint.includes("/stocks")
      ? "stocks"
      : endpoint.includes("/mf")
        ? "mfs"
        : endpoint.includes("/indices")
          ? "indices"
          : "all";

  const [isPollingSync, setIsPollingSync] = useState(false);

  const { data: screenerSyncStatus, refetch: refetchSyncStatus } = useQuery({
    queryKey: [statePrefix, "sync-status"],
    queryFn: () =>
      fetchApi<{ status: string; message: string; target: string }>(
        "/screener/sync-status",
      ),
    refetchInterval: isPollingSync ? 2000 : false,
  });

  useEffect(() => {
    if (screenerSyncStatus?.status === "RUNNING") {
      setIsPollingSync(true);
    } else if (
      screenerSyncStatus?.status === "DONE" ||
      screenerSyncStatus?.status === "ERROR" ||
      screenerSyncStatus?.status === "IDLE"
    ) {
      if (isPollingSync && screenerSyncStatus?.status === "DONE") {
        queryClient.invalidateQueries({ queryKey: [statePrefix] });
      }
      setIsPollingSync(false);
    }
  }, [screenerSyncStatus, isPollingSync, queryClient, statePrefix]);

  const triggerSyncMutation = useMutation({
    mutationFn: () =>
      fetchApi(`/screener/sync?type=${syncTarget}`, { method: "POST" }),
    onSuccess: () => {
      setIsPollingSync(true);
      refetchSyncStatus();
    },
  });

  const isSyncing =
    isPollingSync ||
    screenerSyncStatus?.status === "RUNNING" ||
    triggerSyncMutation.isPending;

  const [selectedItem, setSelectedItem] = useState<T | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [globalAssets, setGlobalAssets] = useSelectedAssets();

  const { data: watchlists = [] } = useQuery({
    queryKey: ["watchlists"],
    queryFn: () => fetchApi("/watchlists"),
  });

  const createAssetMutation = useMutation({
    mutationFn: (item: T) => {
      const defaultBody = {
        identifier: getAssetIdentifier(item),
        asset_type: assetType,
        display_name: getAssetName(item),
      };
      const extraBody = createAssetPayload ? createAssetPayload(item) : {};
      return fetchApi("/assets", {
        method: "POST",
        body: JSON.stringify({ ...defaultBody, ...extraBody }),
      });
    },
  });

  const addToWatchlistMutation = useMutation({
    mutationFn: ({
      watchlistId,
      assetId,
    }: {
      watchlistId: number;
      assetId: number;
    }) =>
      fetchApi(`/watchlists/${watchlistId}/assets`, {
        method: "POST",
        body: JSON.stringify({ asset_id: assetId }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  const handleAddToWatchlist = async (watchlistId: number) => {
    if (!selectedItem) return;
    setIsProcessing(true);
    try {
      const dbAsset = (await createAssetMutation.mutateAsync(
        selectedItem,
      )) as any;
      await addToWatchlistMutation.mutateAsync({
        watchlistId,
        assetId: dbAsset.id,
      });
      setSelectedItem(null);
    } catch (e) {
      console.error("Failed to add to watchlist", e);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddToDashboard = async () => {
    if (!selectedItem) return;
    setIsProcessing(true);
    try {
      const dbAsset = (await createAssetMutation.mutateAsync(
        selectedItem,
      )) as any;
      const isSelected = globalAssets.some(
        (a) => String(a.id) === String(dbAsset.id),
      );
      if (!isSelected && globalAssets.length < 5) {
        setGlobalAssets([
          ...globalAssets,
          {
            id: String(dbAsset.id),
            name: dbAsset.display_name,
            type: assetType,
          },
        ]);
      }
      setSelectedItem(null);
      navigate("/");
    } catch (e) {
      console.error("Failed to add to dashboard", e);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            {title}
          </h1>
          <p className="text-gray-400 mt-1">{subtitle}</p>
        </div>

        <button
          onClick={() => triggerSyncMutation.mutate()}
          disabled={isSyncing}
          className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-400 hover:text-cyan-300 px-4 py-2 rounded-lg transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap self-start sm:self-auto"
          title={`Sync static discovery list for ${title}`}
        >
          <RefreshCw size={16} className={isSyncing ? "animate-spin" : ""} />
          {isSyncing ? "Syncing..." : "Sync Discovery Data"}
        </button>
      </div>

      {isSyncing && (
        <div className="bg-cyan-500/10 border border-cyan-500/30 p-3 rounded-lg flex items-center gap-3 text-cyan-200 text-sm">
          <Loader2 size={16} className="animate-spin text-cyan-400" />
          <span>
            {screenerSyncStatus?.message ||
              "Syncing discovery records from upstream sources..."}
          </span>
        </div>
      )}

      <div className="glass-card p-6 rounded-xl flex flex-col md:flex-row gap-4 border border-white/5">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-3 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search by name or symbol..."
            value={search}
            onChange={handleSearchChange}
            className="w-full bg-[#1a1a24] border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-white focus:outline-none focus:border-cyan-500 transition-colors"
          />
        </div>

        {filters.length > 0 && (
          <div className="flex flex-wrap gap-4">
            {filters.map((f) => (
              <select
                key={f.key}
                value={filterValues[f.key] || ""}
                onChange={(e) => updateFilter(f.key, e.target.value)}
                className="bg-[#1a1a24] border border-white/10 rounded-lg py-2.5 px-4 text-white focus:outline-none focus:border-cyan-500 transition-colors"
              >
                <option value="">{f.label}</option>
                {f.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ))}

            <button
              onClick={() => refetch()}
              className="bg-cyan-600 hover:bg-cyan-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              <Filter size={18} />
              Filter
            </button>
          </div>
        )}
      </div>

      <div className="glass-card border border-white/5 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-300">
            <thead className="bg-white/5 text-gray-400 uppercase text-xs">
              <tr>
                {columns.map((col, idx) => (
                  <th
                    key={idx}
                    className={`px-6 py-4 font-medium ${
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                          ? "text-center"
                          : "text-left"
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
                <th className="px-6 py-4 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-6 py-8 text-center text-cyan-400"
                  >
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                      <span>Loading records...</span>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-6 py-8 text-center text-red-400"
                  >
                    <div className="flex flex-col items-center justify-center gap-3">
                      <span>Failed to load records.</span>
                      <button
                        onClick={() => refetch()}
                        className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600/40 text-red-400 rounded transition-colors text-sm"
                      >
                        Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : !results || results.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    No records found matching your criteria.
                  </td>
                </tr>
              ) : (
                results.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-white/5 transition-colors"
                  >
                    {columns.map((col, idx) => (
                      <td
                        key={idx}
                        className={`px-6 py-4 ${
                          col.align === "right"
                            ? "text-right"
                            : col.align === "center"
                              ? "text-center"
                              : "text-left"
                        }`}
                      >
                        {col.render
                          ? col.render(item)
                          : col.accessorKey
                            ? String(item[col.accessorKey] ?? "N/A")
                            : "N/A"}
                      </td>
                    ))}
                    <td className="px-6 py-4 flex justify-center gap-2">
                      <button
                        onClick={() => setSelectedItem(item)}
                        className="p-1.5 rounded bg-white/5 hover:bg-white/10 text-cyan-400 transition-colors"
                        title="Add to Watchlist or Dashboard"
                      >
                        <Plus size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center px-6 py-4 bg-white/5 border-t border-white/10">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1 || isLoading}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded disabled:opacity-50 transition-colors text-white text-sm"
          >
            Previous
          </button>
          <span className="text-gray-400 text-sm">Page {page}</span>
          <button
            onClick={() => setPage(page + 1)}
            disabled={!results || results.length < 50 || isLoading}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded disabled:opacity-50 transition-colors text-white text-sm"
          >
            Next
          </button>
        </div>
      </div>

      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#0f0f13] border border-white/10 w-full max-w-md rounded-xl shadow-2xl flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-white/10">
              <h3 className="text-xl font-bold text-white">Add Asset</h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-gray-400 hover:text-white transition-colors"
                disabled={isProcessing}
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-white font-medium text-lg">
                  {getAssetName(selectedItem)}
                </p>
                {getAssetSubtext && (
                  <p className="text-gray-400 text-sm">
                    {getAssetSubtext(selectedItem)}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-sm text-gray-400 font-medium uppercase mt-4 mb-2">
                  Add to Dashboard / Global Filter
                </p>
                <button
                  onClick={handleAddToDashboard}
                  disabled={isProcessing || globalAssets.length >= 5}
                  className="w-full flex items-center justify-center gap-2 bg-cyan-600/20 hover:bg-cyan-600/40 border border-cyan-500/30 text-cyan-400 py-3 rounded-lg transition-colors font-medium disabled:opacity-50"
                >
                  {isProcessing ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Play size={18} />
                  )}
                  Add and Analyze Instantly
                </button>
                {globalAssets.length >= 5 && (
                  <p className="text-xs text-amber-500 text-center">
                    Dashboard filter limit reached (max 5)
                  </p>
                )}

                <p className="text-sm text-gray-400 font-medium uppercase mt-6 mb-2">
                  Add to Watchlist
                </p>
                {Array.isArray(watchlists) && watchlists.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">
                    No watchlists created yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {Array.isArray(watchlists) &&
                      watchlists.map((w: any) => (
                        <button
                          key={w.id}
                          onClick={() => handleAddToWatchlist(w.id)}
                          disabled={isProcessing}
                          className="w-full flex items-center justify-between bg-white/5 hover:bg-white/10 border border-white/5 px-4 py-3 rounded-lg transition-colors text-left"
                        >
                          <span className="text-white font-medium">
                            {w.name}
                          </span>
                          <Plus size={16} className="text-gray-400" />
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
