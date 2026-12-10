# Frontend Design & Visualizations

Money Market Helper relies on a dark-mode, glass-morphic design system heavily styled via TailwindCSS v4.

## Consistent Asset Coloring

A core requirement is ensuring an asset is visually identifiable across multiple analytical views simultaneously.
The application leverages the `getAssetColor` utility located in `frontend/src/utils/colors.ts`.

### `getAssetColor` Logic

When an asset is plotted on a chart, its exact database `display_name` is passed into the utility alongside the user's `selectedAssets` array.

1. It attempts to find the strict index of the asset in the `selectedAssets` array to sequentially apply a highly-contrasting color from `ASSET_PALETTE`.
2. If it is plotting a benchmark not present in `selectedAssets`, it hashes the asset's string name to deterministically map it to a color in the palette.

This guarantees that if an asset is assigned the color "Purple" on the Dashboard Cumulative Return chart, it will remain exactly Purple on the Drawdown chart, the Risk-Return Scatter Plot, the Rolling Returns chart, and the Rolling Distribution Bar Chart.

## Charting Libraries

### TradingView Lightweight Charts

Used for intensive, highly interactive time-series plots.

- **Why**: Handles massive datasets (thousands of historical daily price points across 5-8 assets simultaneously) with hardware-accelerated 60fps zooming and panning.
- **Where it's used**:
  - `Dashboard.tsx` -> Cumulative Returns (Base-100 normalization)
  - `Dashboard.tsx` -> Drawdown Chart
  - `RollingReturns.tsx` -> Rolling Excess Returns

### Recharts

Used for aggregations, distinct groupings, and static plotting where time-series interactivity isn't the primary goal.

- **Why**: Highly declarative React components that make rendering custom tooltips and distinct groupings very simple.
- **Where it's used**:
  - `Dashboard.tsx` -> Risk-Return Scatter Plot
  - `RollingReturns.tsx` -> Rolling Distribution Bar Chart
  - `WealthProjections.tsx` -> Compound/SIP Wealth Scenario Bar Charts
