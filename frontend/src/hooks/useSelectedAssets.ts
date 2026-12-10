import { useState, useEffect } from "react";

const selectedAssetsEvent = new EventTarget();

export function useSelectedAssets() {
  const [selectedAssets, setAssets] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem("mmh_selected_assets");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const handleUpdate = () => {
      try {
        const stored = localStorage.getItem("mmh_selected_assets");
        setAssets(stored ? JSON.parse(stored) : []);
      } catch {
        setAssets([]);
      }
    };

    selectedAssetsEvent.addEventListener("update", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      selectedAssetsEvent.removeEventListener("update", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const setSelectedAssets = (newAssets: any[] | ((prev: any[]) => any[])) => {
    setAssets((prev) => {
      const next =
        typeof newAssets === "function" ? newAssets(prev) : newAssets;
      localStorage.setItem("mmh_selected_assets", JSON.stringify(next));
      selectedAssetsEvent.dispatchEvent(new Event("update"));
      return next;
    });
  };

  return [selectedAssets, setSelectedAssets] as const;
}
