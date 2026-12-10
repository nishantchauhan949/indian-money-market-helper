# Money Market Helper Documentation

Welcome to the documentation for **Money Market Helper**, a robust, self-hosted financial tracking and analytical platform.

This directory contains deep technical breakdowns of the various systems powering the application.

## Table of Contents

1. [Project Architecture](architecture.md)
   - Breakdown of the FastAPI backend, React 19 frontend, and the `indian-market-lib` compute engine.
   - Core data flow and incremental fetching strategy.
2. [State Management](state_management.md)
   - The dual-sync strategy utilizing URLs and LocalStorage.
   - Deep-linking capabilities and cross-tab event synchronization.
3. [Financial Calculations & Methodology](financial_calculations.md)
   - The math behind Rolling Returns and Wealth Projections.
   - Apples-to-apples Temporal Truncation logic.
4. [Frontend & Visualizations](frontend.md)
   - Charting library selections (TradingView vs Recharts).
   - Global deterministic asset coloring (`getAssetColor`).

> **Note**: For planning artifacts, deployment configurations, and database schemas, please refer to the `README.md` and the master-plan located in the root of the project.
