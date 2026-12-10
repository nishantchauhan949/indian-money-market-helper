# Money Market Helper 📈

<div align="center">
  <p>A self-hosted, highly interactive financial dashboard for tracking, analyzing, and projecting Indian market assets (Stocks, Mutual Funds, and Indices).</p>
</div>

---

## 🌟 Features

- **Advanced Cross-Asset Analysis**: Instantly compare Stocks, Mutual Funds, and Indices using normalized base-100 cumulative return charts.
- **Deep Risk Metrics**: Visualizations for Historical Drawdowns and Annualized Risk vs Return (Volatility vs CAGR) scatter plots.
- **Rolling Returns**: Continuous rolling CAGR return analysis over dynamically adjustable trading-day windows to visualize true behavioral momentum.
- **Interactive Wealth Projections**: Powerful interactive calculators for Lump Sum and Step-up SIPs projected up to 40 years across multiple risk scenarios (Expected, Average, Pessimistic, Black Swan).
- **Comprehensive Screeners**: Instant searching and filtering for Mutual Funds (by Fund House & Category), Stocks, Indices, and ETFs (with Fund House/Issuer metadata and trailing 1Y/3Y/5Y returns).
- **Automated Corporate Action Adjustment**: Continuous split and bonus price adjustments (combining official `nselib` equity disclosures, known ETF split registries, and an Automagic Price-Ratio Detector) ensuring smooth, un-distorted long-term charts.
- **Selective & Global Asset Refetching**: Pick and choose specific assets to purge and refetch from inception date (`1970-01-01`), or incrementally catch up on missing market days without deleting existing records.
- **On-Demand & Scheduled Discovery Sync**: Integrated background task manager to pull discovery lists targeted by asset type (ETFs, Stocks, MFs, Indices, All) and auto-refresh UI tables without manual page reloads.
- **Live Market Overview**: Track real-time indices (Nifty 50, Bank, Midcap, Smallcap), top gainers/losers, and market breadth.
- **Custom Watchlists**: Create, save, and instantly load custom baskets of assets across any of the analytical dashboards.
- **Persistent Dashboards**: Configuration states (searches, date filters, selected assets) are instantly synced across your URL and LocalStorage, enabling perfect deep-linking and session continuity. _(See [State Management](docs/state_management.md))_
- **Global Color Synchronization**: Assets are mapped to a deterministic, high-contrast color palette, ensuring a fund will maintain the exact same color across every chart and dashboard view for maximum readability. _(See [Frontend Visualizations](docs/frontend.md))_

> 📚 **Looking for technical details?** Dive into our dedicated technical documentation:
>
> - 🏛️ [System Architecture & Data Flow](docs/architecture.md)
> - 🔄 [Dual-Sync State Management](docs/state_management.md)
> - 📐 [Financial Calculations & Math](docs/financial_calculations.md)
> - 🎨 [Frontend & Visualizations](docs/frontend.md)
> - 📋 [Full Project Changelog](CHANGELOG.md)

## 🏗️ Architecture & Tech Stack

This project is built as a robust, Dockerized microservice architecture:

- **Frontend (`/frontend`)**: React 19, Vite, TypeScript, Tailwind CSS v4. Data visualization powered by **Recharts** and **TradingView Lightweight Charts**. State management via **TanStack Query**.
- **Backend (`/backend`)**: **FastAPI** powering the REST API. Asynchronous database operations using **SQLAlchemy** (with `aiosqlite`), schema management via **Alembic**, and background task scheduling via **APScheduler**.
- **Core Library (`/packages/indian-market-lib`)**: A standalone Python library engineered to handle polite rate-limiting, fuzzy-name resolution (via `mfapi.in`), and robust historical data extraction (via `nselib`).

## 🚀 Getting Started (Local Development)

### Prerequisites

- Docker and Docker Compose
- Node.js & `npm` (if running frontend outside container)
- Python 3.13 & `uv` (if running backend outside container)

### Quickstart (Docker Compose)

The easiest way to run the entire stack locally is using the provided development compose file.

1. Clone the repository.
2. (Optional) Copy `.env.example` to `.env` if you want to override default ports.
3. Start the stack:
   ```bash
   docker compose -f docker/dev/docker-compose.yaml up -d --build
   ```
4. Access the **Frontend UI** at `http://localhost:13102`.
5. Access the **Backend API Docs** at `http://localhost:13002/docs`.

_Note: The backend container uses an intelligent entrypoint (`docker/entrypoint.py`) that will automatically run Alembic migrations and seed the database with core assets on startup!_

## ⚙️ Data Management

Because historical market data is vast, the application relies on flexible data management systems:

- Head to the **Settings** page in the sidebar.
- Use **Selective Asset Data Refetch** to pick specific portfolio assets to wipe and refetch from inception date (`1970-01-01`), or click the refetch icon ($\circlearrowleft$) directly next to any tracked asset.
- Click **Fetch Missing Data** to incrementally download missing historical price data for all tracked assets.
- Click **Sync Screener Data** (or individual Screener header sync buttons) to pull fresh discovery lists for Stocks, ETFs, Mutual Funds, or Indices with real-time status banners and automatic UI reloads.

## 🚢 Production Deployment (CI/CD)

The project includes pre-configured **Gitea Actions** pipelines (`.gitea/workflows/dev.yaml` and `prod.yaml`). To enable automatic deployments on `git push`, configure the following in your Gitea Repository (**Settings -> Actions -> Secrets/Variables**):

### 🔐 Secrets

- `REGISTRY_TOKEN`: Your Gitea access token (requires `write:packages` scope) for `docker login`.

### 📝 Variables

**1. Core/Shared Variables**

- `REGISTRY_URL`: e.g., `git.example.com`
- `IMAGE_OWNER`: e.g., `username`

**2. Development Environment (`_DEV` suffix)**

- `CORS_ORIGINS_DEV`: e.g., `["*"]`
- `BACKEND_URL_DEV`: e.g., `http://localhost:13002`
- `BACKEND_PORT_DEV`: `13002`
- `FRONTEND_PORT_DEV`: `13102`
- `DATABASE_URL_DEV`: `sqlite+aiosqlite:///./data/data.db`
- `DATA_REFRESH_HOUR_DEV`: `16`
- `DATA_REFRESH_MINUTE_DEV`: `30`
- `REQUEST_DELAY_SECONDS_DEV`: `0.4`
- `WORKERS_DEV`: `1`
- `DEBUG_DEV`: `true`
- `ANALYSIS_CACHE_TTL_SECONDS_DEV`: `21600`
- `AMFI_CACHE_TTL_SECONDS_DEV`: `43200`

**3. Production Environment (`_PROD` suffix)**

- Must use the exact same keys as above, but with the `_PROD` suffix (e.g., `BACKEND_PORT_PROD: 13001`, `DEBUG_PROD: false`, `ANALYSIS_CACHE_TTL_SECONDS_PROD: 21600`, `CORS_ORIGINS_PROD: ["https://money.yourdomain.com"]`).

Once configured, the pipelines will securely inject these variables into the deployment environments, fully isolating your Dev and Prod builds without altering code!

## 🤝 Contributing

Contributions are welcome! If you intend to add new analytical charts, please ensure they adhere to the dark-mode glassmorphic design system defined in `frontend/src/index.css`.

---

_Disclaimer: This software is for informational purposes only and does not constitute financial advice._
