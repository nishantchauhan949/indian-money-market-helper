# Testing Documentation

This document describes the testing strategy and commands for Money Market Helper.

## 1. Backend Testing

Backend unit and integration tests are located in `backend/tests/`.

### Running Backend Tests

```bash
cd backend
PYTHONPATH=src uv run pytest
```

### Test Coverage Highlights

- **`tests/test_screener.py`**:
  - `test_screener_service_mf_query`: Validates search, fund house, category filtering, and pagination for `DiscoveryMF`.
  - `test_screener_service_stock_query`: Validates market cap categorization (Large Cap, Mid Cap, Small Cap, Micro Cap) and search for `DiscoveryStock`.
  - `test_screener_service_index_query`: Validates benchmark and sector index search for `DiscoveryIndex`.
  - `test_screener_service_etf_query`: Validates underlying asset filtering for `DiscoveryETF`.
  - `test_screener_returns_enrichment`: Verifies on-the-fly CAGR trailing returns (1Y, 3Y, 5Y) calculation from the `Price` table.
  - `test_screener_api_endpoints`: Verifies FastAPI REST endpoints (`/api/v1/screener/mf`, `/api/v1/screener/stocks`, `/api/v1/screener/indices`, `/api/v1/screener/etfs`, `/api/v1/screener/sync`).

## 2. Core Package Testing

The core math and fetcher library tests are located in `packages/indian-market-lib/tests/`.

```bash
cd packages/indian-market-lib
PYTHONPATH=src uv run pytest
```

## 3. Frontend Testing & Type Safety

Frontend type safety and build verification:

```bash
cd frontend
npx tsc --noEmit
npm run build
```
