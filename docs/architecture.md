# Project Architecture

Money Market Helper is a multi-container, self-hosted web application for financial analysis. The architecture revolves around minimizing downstream API requests by caching historical data and treating the local SQLite database as the single source of truth.

## High-Level Components

1. **Frontend (`/frontend`)**
   - React 19, Vite, TypeScript, TailwindCSS v4.
   - **Routing**: `react-router-dom` for client-side routing.
   - **State**: React Query (`@tanstack/react-query`) handles all asynchronous data fetching, caching, and error states.
   - **Charts**:
     - _TradingView Lightweight Charts_: Used for heavy time-series data (Cumulative Returns, Drawdown, Rolling CAGR).
     - _Recharts_: Used for static aggregations (Scatter plots, Bar charts).

2. **Backend (`/backend`)**
   - FastAPI for the REST API layer.
   - **Database**: SQLite with `aiosqlite` for asynchronous driver support. ORM managed by SQLAlchemy.
   - **Schema Migrations**: Managed via Alembic.
   - **Background Jobs**: `APScheduler` handles scheduled daily data refreshes (e.g., market close at 16:30 IST), weekly screener list syncs, and asynchronous on-demand task execution.

3. **Core Library (`/packages/indian-market-lib`)**
   - Standalone Python library designed for pure calculation and upstream fetching.
   - Responsible for fuzzy-matching logic (`mfapi.in`), NSE upstream fetches, and mathematical computations (CAGR, Volatility, Sharpe, Beta).
   - _Design Rule_: The library is strictly computation/fetching. It does not interact with the FastAPI Database directly.

## Data Flow & Inception Fetch Strategy

When a user requests analysis for an asset (e.g., viewing it on the Dashboard or adding it to a Watchlist), it becomes a **"Tracked Asset"** and is permanently stored in the `assets` database table. The system **never** arbitrarily fetches or stores data for the thousands of untracked mutual funds or stocks to save disk space and network bandwidth.

1. **DB Check**: The Backend verifies if the tracked asset has historical price data spanning the requested date range.
2. **Gap Fill**: If prices exist up to last month but today is requested, the system automatically fetches _only_ the missing dates from the upstream provider.
3. **Earliest Inception Horizon**: When a new asset is added or refetched, the system queries upstream from `settings.earliest_fetch_date` (`1970-01-01`) to `today`. Upstream chunking engines in `indian-market-lib` step backwards 1 year at a time until the true inception/listing date is reached.
4. **Database Write**: The newly fetched raw exchange prices are appended to the `prices` table (`raw_close_price`).
5. **Corporate Action Adjustment**: Continuous split and bonus multipliers are applied backwards to calculate `Price.close_price`.
6. **Analysis Generation**: The combined adjusted dataset is passed into `AnalysisService` to compute normalized base-100 returns and risk metrics.
7. **Response**: Computed data is sent to the Frontend.

### Selective Asset Refetching & "Fetch Missing Data"

- **Selective Data Refetching (`POST /api/v1/settings/refetch-assets`)**: Purges `prices` and `corporate_actions` tables for specific selected assets, resets asset date ranges, and refetches data from inception (`1970-01-01`) to present date. UI controls include a multi-select picker card in Settings (Option A) and direct 1-click refetch action buttons ($\circlearrowleft$) per asset (Option B).
- **Incremental Fetch ("Fetch Missing Data")**: Automatically runs the Gap Fill (Step 2) on all Tracked Assets without deleting existing records.

## Corporate Action & Split Adjustment Engine

Raw historical stock and ETF price feeds from exchanges often exhibit artificial single-day drops (e.g., a stock dropping 10:1 from ₹1,290 to ₹129 on a face value split date). To prevent these drops from distorting cumulative returns and charts, the backend implements a 3-layered Corporate Action Engine:

1. **Official `nselib` Corporate Actions**: Fetches official equity split and bonus disclosures from NSE capital market feeds.
2. **Known ETF Split Registries**: Manages known ETF unit split dates (e.g., Nippon BeES ETFs 10:1 split on Dec 19, 2019, excluding fixed-NAV assets like `LIQUIDBEES`).
3. **Automagic Corporate Action Detector**: Scans historical raw price feeds for unannounced single-day price drops ($\ge 40\%$) and automagically tags them as `AUTO_SPLIT` events with calculated multipliers (10:1, 5:1, 4:1, 3:1, 2:1, 1.5:1).

**Ex-Date Deduplication**: Corporate action events are strictly deduplicated by `ex_date` to prevent compounding or double-counting between official disclosures and automagic detection.

## Caching Layer (`AppCache`)

To ensure high performance and prepare for future distributed deployments (e.g., Valkey or Redis), the backend utilizes a centralized async caching interface located in `src/app/cache.py`.

1. **Analysis Namespace**: Caches the computationally heavy Pandas math (Cumulative, Drawdowns, Projections) based on the exact permutation of selected assets and date ranges.
2. **AMFI Namespace**: Caches the large text file fetched from the upstream MF API to prevent IP rate limits.

**Configuration**: Both caches are configured via environment variables (`ANALYSIS_CACHE_TTL_SECONDS` and `AMFI_CACHE_TTL_SECONDS`) and fall back to in-memory `cachetools.TTLCache` instances.
**Invalidation**: When historical price data is fetched or updated for tracked assets, `await AppCache.clear_all()` is executed to guarantee charts never serve stale metrics. (Static discovery list syncs do not invalidate analysis cache).

## Backend Directory Structure

- `src/app/main.py`: Application entrypoint.
- `src/app/api/v1/`: API route definitions (split by domains: `assets`, `analysis`, `screener`, `watchlists`, `settings`, `market`).
- `src/app/services/`: Service layer containing business logic (`AnalysisService`, `DataService`, `ScreenerService`, `MarketService`).
- `src/app/models/`: SQLAlchemy DB models (`Asset`, `Price`, `CorporateAction`, `User`, `Watchlist`, `DiscoveryMF`, `DiscoveryStock`, `DiscoveryIndex`, `DiscoveryETF`).

## Screener & Discovery Architecture

To support instantaneous searching and filtering across 15,000+ mutual funds, 2,400+ stocks, 130+ indices, and 120+ ETFs without memory bloat or god-table sparsity, Money Market Helper uses separate SQLite discovery tables:

1. **`discovery_mfs`**: Scheme code identifier, name, fund house, category, scheme type.
2. **`discovery_stocks`**: Symbol, company name, ISIN, market cap category (`Large Cap`, `Mid Cap`, `Small Cap`, `Micro Cap`).
3. **`discovery_indices`**: Symbol, index name.
4. **`discovery_etfs`**: Symbol, ETF name, fund house / issuer, underlying index/asset.

### Querying & On-Demand Sync

- **Direct DB Queries**: API queries SQLite discovery tables directly using indexed search and filtering fields (~1.2ms scan time).
- **Dynamic Returns**: Trailing returns (1Y, 3Y, 5Y) are calculated on-the-fly for assets actively tracked in `assets` and `prices` tables.
- **Granular On-Demand Sync**: Users can trigger targeted or global discovery data syncs via the UI (e.g. `POST /api/v1/screener/sync?type=etfs|stocks|mfs|indices|all`). APScheduler executes the sync in the background while the frontend polls `GET /api/v1/screener/sync-status`.
- **Auto-Refresh**: Upon sync completion, the frontend automatically invalidates TanStack Query caches to load fresh discovery rows without requiring a manual page refresh.
