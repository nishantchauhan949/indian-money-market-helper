import { useState } from "react";
import { Star, Plus, Trash2, Edit2, Play, X, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AssetPicker from "../components/ui/AssetPicker";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi } from "../api/client";

export default function Watchlists() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Fetch Watchlists from API
  const { data: watchlists = [], isLoading } = useQuery<any[]>({
    queryKey: ["watchlists"],
    queryFn: () => fetchApi<any[]>("/watchlists"),
  });

  // API Mutations
  const createWatchlist = useMutation<any, any, any>({
    mutationFn: (data: { name: string; description: string }) =>
      fetchApi<any>("/watchlists", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  const updateWatchlist = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name: string; description: string };
    }) =>
      fetchApi(`/watchlists/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  const deleteWatchlist = useMutation({
    mutationFn: (id: string) =>
      fetchApi(`/watchlists/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  const addAssetToWatchlist = useMutation({
    mutationFn: ({
      watchlistId,
      assetId,
    }: {
      watchlistId: string;
      assetId: string;
    }) =>
      fetchApi(`/watchlists/${watchlistId}/assets`, {
        method: "POST",
        body: JSON.stringify({
          asset_id: parseInt(assetId),
          sort_order: 0,
          is_benchmark: false,
        }),
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  const removeAssetFromWatchlist = useMutation({
    mutationFn: ({
      watchlistId,
      assetId,
    }: {
      watchlistId: string;
      assetId: string;
    }) =>
      fetchApi(`/watchlists/${watchlistId}/assets/${assetId}`, {
        method: "DELETE",
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [formName, setFormName] = useState("");
  const [formBenchmark, setFormBenchmark] = useState("NIFTY 50");
  const [formAssets, setFormAssets] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const handleLoad = (id: string) => {
    navigate(`/?watchlist=${id}`);
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormName("");
    setFormBenchmark("NIFTY 50");
    setFormAssets([]);
    setIsModalOpen(true);
  };

  const openEditModal = (w: any) => {
    setEditingId(String(w.id));
    setFormName(w.name);
    setFormBenchmark(w.description || "NIFTY 50"); // using description for benchmark temporarily

    // Convert API items back to form assets
    const assets = (w.items || []).map((item: any) => ({
      id: String(item.asset.id),
      name: item.asset.display_name,
      type: item.asset.asset_type,
    }));
    setFormAssets(assets);
    setIsModalOpen(true);
  };

  const saveWatchlist = async () => {
    if (!formName.trim()) return;
    setIsSaving(true);

    try {
      let currentWatchlistId = editingId;

      if (currentWatchlistId) {
        // Update existing
        await updateWatchlist.mutateAsync({
          id: currentWatchlistId,
          data: { name: formName, description: formBenchmark },
        });
      } else {
        // Create new
        const newW = await createWatchlist.mutateAsync({
          name: formName,
          description: formBenchmark,
        });
        currentWatchlistId = String(newW.id);
      }

      // Sync Assets: Find which to add and which to remove
      if (currentWatchlistId) {
        // Get the existing watchlist to compare
        const existingWatchlist = watchlists.find(
          (w: any) => String(w.id) === currentWatchlistId,
        );
        const existingAssetIds = (existingWatchlist?.items || []).map(
          (i: any) => String(i.asset.id),
        );
        const newAssetIds = formAssets.map((a) => String(a.id));

        const toAdd = newAssetIds.filter(
          (id: string) => !existingAssetIds.includes(id),
        );
        const toRemove = existingAssetIds.filter(
          (id: string) => !newAssetIds.includes(id),
        );

        // Wait for all mutations to finish
        for (const assetId of toAdd) {
          await addAssetToWatchlist.mutateAsync({
            watchlistId: currentWatchlistId,
            assetId,
          });
        }
        for (const assetId of toRemove) {
          await removeAssetFromWatchlist.mutateAsync({
            watchlistId: currentWatchlistId,
            assetId,
          });
        }
      }

      setIsModalOpen(false);
    } catch (e) {
      console.error("Failed to save watchlist:", e);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-cyan-400" size={32} />
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Star className="text-amber-400" /> Watchlists
        </h2>
        <button
          onClick={openNewModal}
          className="flex items-center gap-2 bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-lg transition-colors font-medium"
        >
          <Plus size={18} /> New Watchlist
        </button>
      </div>

      {watchlists.length === 0 ? (
        <div className="text-center text-gray-500 py-12 glass-card rounded-xl">
          No watchlists found. Create one to get started!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {watchlists.map((watchlist: any) => (
            <div
              key={watchlist.id}
              className="glass-card p-6 rounded-xl border border-white/10 hover:border-white/20 transition-all flex flex-col"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-lg font-semibold text-white">
                  {watchlist.name}
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => openEditModal(watchlist)}
                    className="text-gray-400 hover:text-cyan-400 transition-colors"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => deleteWatchlist.mutate(String(watchlist.id))}
                    className="text-gray-400 hover:text-red-400 transition-colors"
                    disabled={deleteWatchlist.isPending}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
                    Benchmark
                  </p>
                  <div className="inline-block bg-white/5 border border-white/10 px-2 py-1 rounded text-sm text-amber-400">
                    {watchlist.description || "NIFTY 50"}
                  </div>
                </div>

                <div>
                  <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
                    Assets ({(watchlist.items || []).length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(watchlist.items || []).map((item: any) => (
                      <span
                        key={item.asset.id}
                        className="bg-white/10 px-2 py-1 rounded text-xs text-gray-300"
                      >
                        {item.asset.display_name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleLoad(String(watchlist.id))}
                className="mt-6 w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 py-2 rounded-lg transition-colors text-sm font-medium"
              >
                <Play size={16} className="text-cyan-400" /> Load in Dashboard
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Custom Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#0f0f13] border border-white/10 w-full max-w-lg rounded-xl shadow-2xl flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-white/10">
              <h3 className="text-xl font-bold text-white">
                {editingId ? "Edit Watchlist" : "Create Watchlist"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1 overflow-y-auto">
              <div>
                <label className="block text-sm text-gray-400 mb-2 font-medium">
                  Watchlist Name
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Retirement Portfolio"
                  className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2 font-medium">
                  Benchmark
                </label>
                <input
                  type="text"
                  value={formBenchmark}
                  onChange={(e) => setFormBenchmark(e.target.value)}
                  placeholder="e.g. NIFTY 50"
                  className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2 font-medium">
                  Manage Assets
                </label>
                <div className="bg-black/20 p-4 rounded-lg border border-white/5">
                  <AssetPicker
                    selectedAssets={formAssets}
                    onChange={setFormAssets}
                    maxAssets={10}
                  />
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-white/10 flex justify-end gap-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={saveWatchlist}
                disabled={!formName.trim() || isSaving}
                className="bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2 rounded-lg transition-colors font-medium flex items-center gap-2"
              >
                {isSaving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : null}
                {isSaving ? "Saving..." : "Save Watchlist"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
