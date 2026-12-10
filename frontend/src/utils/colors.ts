export const ASSET_PALETTE = [
  "#22d3ee", // Cyan
  "#a78bfa", // Purple
  "#f59e0b", // Amber
  "#ec4899", // Pink
  "#10b981", // Emerald
  "#3b82f6", // Blue
  "#f43f5e", // Rose
  "#84cc16", // Lime
];

export const getAssetColor = (
  assetName: string,
  selectedAssets: any[],
  fallbackIndex?: number,
) => {
  const idx = selectedAssets.findIndex((a) => a.name === assetName);
  if (idx !== -1) return ASSET_PALETTE[idx % ASSET_PALETTE.length];

  if (fallbackIndex !== undefined)
    return ASSET_PALETTE[fallbackIndex % ASSET_PALETTE.length];

  // Hash fallback
  let hash = 0;
  for (let i = 0; i < assetName.length; i++) {
    hash = assetName.charCodeAt(i) + ((hash << 5) - hash);
  }

  let colorIdx = Math.abs(hash) % ASSET_PALETTE.length;

  // Anti-collision: avoid colors already claimed by primary selected assets
  const usedIndices = new Set(
    selectedAssets.map((_, i) => i % ASSET_PALETTE.length),
  );

  if (usedIndices.size < ASSET_PALETTE.length) {
    while (usedIndices.has(colorIdx)) {
      colorIdx = (colorIdx + 1) % ASSET_PALETTE.length;
    }
  }

  return ASSET_PALETTE[colorIdx];
};
