# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added

- **Selective Asset Data Refetching**:
  - Implemented `POST /api/v1/settings/refetch-assets` endpoint to purge stored price and corporate action records for specific selected assets and refetch from inception date.
  - Added **Selective Asset Data Refetch** multi-select picker card in `Settings.tsx` with category filters (`ALL`, `MFs`, `STOCKS`, `INDICES`, `ETFs`), Select Filtered shortcuts, stored date range badges, and a "Refetch Selected ($N$)" action button (Option A).
  - Added direct 1-click refetch action buttons ($\circlearrowleft$) per tracked asset (Option B).
- **Centralized Earliest Fetch Date Configuration (`1970-01-01`)**:
  - Added `settings.earliest_fetch_date = date(1970, 1, 1)` in `config.py`, removing the artificial year 2000 fallback cutoff across backend services (`assets.py`, `analysis.py`, `data_service.py`, `analysis_service.py`) so assets pull full historical inception data.
- **Corporate Action Split & Bonus Adjustment Engine**:
  - 3-layered engine combining official `nselib` equity split/bonus disclosures, known ETF unit split registries (e.g., Nippon BeES 10:1 split on Dec 19, 2019, excluding fixed-NAV assets like `LIQUIDBEES`), and an **Automagic Price-Ratio Detector**.
  - **Automagic Corporate Action Detector**: Scans historical raw price feeds for unannounced single-day price drops ($\ge 40\%$) and automagically tags them as `AUTO_SPLIT` events with calculated multipliers (10:1, 5:1, 4:1, 3:1, 2:1, 1.5:1).
  - **Ex-Date Deduplication**: Strictly deduplicates corporate action events by `ex_date` to prevent compounding or double-counting between official disclosures and automagic detection.
- **Targeted & Global Screener Discovery Sync**:
  - Implemented `POST /api/v1/screener/sync?type=etfs|stocks|mfs|indices|all` and `GET /api/v1/screener/sync-status` endpoints for granular or full discovery data syncs.
  - Added a **"Sync Discovery Data"** header refresh button & live loader banner in `BaseScreenerView.tsx` and a **"Screener Discovery Data Synchronization"** card in `Settings.tsx`.
  - Added automatic TanStack Query cache invalidation (`queryClient.invalidateQueries({ queryKey: [statePrefix] })`) upon sync completion so screener tables auto-refresh without requiring manual page reload.
- **ETF Fund House / Issuer Column**: Added `fund_house` column to `discovery_etfs` model and database schema, updated `ScreenerService` to extract clear human-readable Fund House names from `nselib` instrument names, and updated `ETFScreener.tsx` to render Fund House / Issuer columns and filters.
- **Stock, Index, and ETF Screeners (Phase 1.5)**: Integrated separate high-performance screener tables for Stocks, Benchmark/Sector Indices, and ETFs into SQLite (`discovery_stocks`, `discovery_indices`, `discovery_etfs`).
- **BaseScreenerView Shared Component**: Extracted common screener layout, search bar, filters, table, pagination, and modal into a reusable React component with isolated `useDualSyncState` parameter prefixes (`mf_screener`, `stock_screener`, `index_screener`, `etf_screener`).
- **Market Cap Categorization for Equities**: Automated stock market cap categorization (`Large Cap`, `Mid Cap`, `Small Cap`, `Micro Cap`) during background sync by cross-referencing `nselib` equity lists against Nifty 50, Nifty Next 50, Nifty Midcap 150, and Nifty Smallcap 250 lists.
- **Weekly Discovery Background Sync**: Configured an automated APScheduler weekly cron job to sync static discovery data from `nselib` and `portal.amfi` into SQLite.
- **On-the-Fly Trailing Returns**: Dynamic calculation of 1Y, 3Y, and 5Y CAGR trailing returns for actively tracked screener items directly from local DB price records.
- **Dual-Sync State Management**: Implemented a robust `useDualSyncState` custom React hook to persist user configuration (searches, filters, projection inputs, selected scenarios, paginations) simultaneously across URL Search Parameters and LocalStorage. This enables seamless deep-linking/bookmarking while maintaining session persistence across page navigations.
- **Global Color Synchronization**: Implemented a centralized color synchronization utility (`getAssetColor`) that consistently maps asset display names to deterministic colors from a curated financial palette. Assets now maintain identical colors across all views (Cumulative Returns, Drawdown, Risk-Return Scatter, Rolling Returns, and Rolling Distribution).
- **Custom Chart Legends**: Built custom flex-wrap legends for TradingView LightweightCharts and Recharts Scatter plots to surface accurate asset coloring and improve multi-asset legibility.
- **Subagent Codebase Audits**: Executed comprehensive AI-agent codebase audits across the backend, frontend, analysis library, and CI/CD pipelines to proactively resolve hardcoded values, missing indexes, and unoptimized queries.

### Fixed

- **HTTP 204 No Content Response Handling**: Updated `fetchApi` in `frontend/src/api/client.ts` to return `null` for HTTP 204 status instead of parsing `response.json()`, resolving `SyntaxError` when deleting watchlists or assets.
- **Cache Invalidation Scoping**: Scoped `AppCache.clear_all()` strictly to asset price fetching/updating tasks (`jobs.py` & `settings.py`), preserving heavy analysis chart caches during static screener discovery syncs.
- **"Add and Analyze" Race Condition**: Refactored the `POST /api/v1/assets` endpoint backend logic to synchronously wait for initial historical price data to be fetched and stored in the database _before_ returning `200 OK`. This prevents the frontend from navigating to the Dashboard prematurely and rendering blank charts.
- **Screener State Loss**: Replaced localized component state with the new `useDualSyncState` in the Mutual Fund Screener, completely resolving the issue where navigating away and returning would wipe out the user's active search queries, fund house filters, and category filters.
- **Infinite Render Loop**: Fixed a critical infinite loop triggered by React Router's `setSearchParams` inside `useEffect` by implementing strict equality checks and stabilizing serialize/deserialize functions with `useRef`.
- **Chart Color Override Bug**: Resolved a bug in the `LightweightChart` wrapper where passing a `lineColor` prop was unintentionally overriding all multi-series lines to Cyan, breaking the asset palette.
- **Destructuring Crashes**: Patched a `TypeError: can't access property "length", globalAssets is undefined` in `Screener.tsx` triggered during asset addition.
