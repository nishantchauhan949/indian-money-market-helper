import pandas as pd
import numpy as np
from datetime import date
from sqlalchemy import select

from app.models.asset import Asset
from indian_market_lib.analysis.metrics import calculate_metrics
from indian_market_lib.analysis.rolling import compute_rolling_returns
from indian_market_lib.config import config
from app.config import settings
from app.cache import AppCache


class AnalysisService:
    def __init__(self, data_service):
        self.data_service = data_service

    async def _get_asset_names(self, asset_ids: list[int]) -> dict:
        if not asset_ids:
            return {}
        result = await self.data_service.session.execute(
            select(Asset.id, Asset.display_name).where(Asset.id.in_(asset_ids))
        )
        return {row.id: row.display_name for row in result.all()}

    async def get_compare_data(
        self, asset_ids: list[int], start_date: date, end_date: date
    ):
        cache_key = (
            f"compare_{','.join(map(str, sorted(asset_ids)))}_{start_date}_{end_date}"
        )
        cached = await AppCache.get("analysis", cache_key)
        if cached:
            return cached

        names = await self._get_asset_names(asset_ids)

        import asyncio

        tasks = [
            self.data_service.get_prices(aid, start_date, end_date) for aid in asset_ids
        ]
        df_results = await asyncio.gather(*tasks)

        dfs = []
        for aid, df in zip(asset_ids, df_results):
            if not df.empty:
                df = df.rename(columns={"Price": names.get(aid, str(aid))})
                dfs.append(df)

        if not dfs:
            return {"cumulative": [], "drawdown": [], "metrics": [], "scatter": []}

        df_combined = pd.concat(dfs, axis=1).sort_index()
        # To ensure fair comparison, truncate to the latest common inception date
        latest_start = df_combined.apply(lambda col: col.first_valid_index()).max()
        if pd.notna(latest_start):
            df_combined = df_combined.loc[latest_start:]

        df_combined = df_combined.ffill().bfill()
        df_normalized = (df_combined / df_combined.iloc[0]) * 100

        benchmark_name = names.get(asset_ids[0], str(asset_ids[0]))
        metrics_df = calculate_metrics(
            df_combined,
            df_normalized,
            benchmark_col=benchmark_name,
            risk_free_rate=settings.risk_free_rate,
        )

        roll_max = df_combined.cummax()
        drawdown = (df_combined - roll_max) / roll_max * 100

        df_normalized_out = df_normalized.copy()
        df_normalized_out.index = df_normalized_out.index.strftime("%Y-%m-%d")
        cumulative_records = (
            df_normalized_out.reset_index()
            .rename(columns={"index": "date"})
            .to_dict(orient="records")
        )

        drawdown_out = drawdown.copy()
        drawdown_out.index = drawdown_out.index.strftime("%Y-%m-%d")
        drawdown_records = (
            drawdown_out.reset_index()
            .rename(columns={"index": "date"})
            .to_dict(orient="records")
        )

        scatter = []
        for row in metrics_df.to_dict(orient="records"):
            try:
                vol_val = float(str(row["Volatility (%)"]).replace("%", ""))
                cagr_val = float(str(row["CAGR (%)"]).replace("%", ""))
            except Exception:
                vol_val = 0.0
                cagr_val = 0.0
            scatter.append(
                {
                    "name": row["Asset Name & Type"],
                    "volatility": vol_val,
                    "cagr": cagr_val,
                }
            )

        result = {
            "cumulative": cumulative_records,
            "drawdown": drawdown_records,
            "metrics": metrics_df.to_dict(orient="records"),
            "scatter": scatter,
        }
        await AppCache.set("analysis", cache_key, result)
        return result

    async def get_rolling_data(
        self,
        asset_ids: list[int],
        benchmark_asset_id: int,
        window: str,
        start_date: date,
        end_date: date,
    ):
        cache_key = f"rolling_{','.join(map(str, sorted(asset_ids)))}_{benchmark_asset_id}_{window}_{start_date}_{end_date}"
        cached = await AppCache.get("analysis", cache_key)
        if cached:
            return cached

        all_ids = list(set(asset_ids + [benchmark_asset_id]))
        names = await self._get_asset_names(all_ids)

        import asyncio

        tasks = [
            self.data_service.get_prices(aid, start_date, end_date) for aid in all_ids
        ]
        df_results = await asyncio.gather(*tasks)

        dfs = []
        for aid, df in zip(all_ids, df_results):
            if not df.empty:
                df = df.rename(columns={"Price": names.get(aid, str(aid))})
                dfs.append(df)

        if not dfs:
            return {
                "series": [],
                "distribution": [],
                "excess_return": [],
                "summary": [],
            }

        df_combined = pd.concat(dfs, axis=1).sort_index()
        latest_start = df_combined.apply(lambda col: col.first_valid_index()).max()
        if pd.notna(latest_start):
            df_combined = df_combined.loc[latest_start:]

        df_combined = df_combined.ffill().bfill()

        trading_days = config.annual_trading_days
        window_map = {
            "1M": max(1, trading_days // 12),
            "6M": max(1, trading_days // 2),
            "1Y": trading_days,
            "3Y": trading_days * 3,
            "5Y": trading_days * 5,
            "7Y": trading_days * 7,
            "10Y": trading_days * 10,
        }
        window_days = window_map.get(window, trading_days)

        if len(df_combined) <= window_days:
            return {
                "series": [],
                "distribution": [],
                "excess_return": [],
                "summary": [],
            }

        rolling = compute_rolling_returns(df_combined, window_days) * 100

        rolling_out = rolling.copy()
        rolling_out.index = rolling_out.index.strftime("%Y-%m-%d")
        series_records = (
            rolling_out.reset_index()
            .rename(columns={"index": "date"})
            .to_dict(orient="records")
        )

        benchmark_name = names.get(benchmark_asset_id, str(benchmark_asset_id))

        excess = pd.DataFrame()
        for aid in asset_ids:
            if aid != benchmark_asset_id:
                name = names.get(aid, str(aid))
                if name in rolling.columns and benchmark_name in rolling.columns:
                    excess[name] = rolling[name] - rolling[benchmark_name]

        if not excess.empty:
            excess.index = excess.index.strftime("%Y-%m-%d")
        excess_records = (
            excess.reset_index()
            .rename(columns={"index": "date"})
            .to_dict(orient="records")
        )

        # Distribution
        dist_data = []
        buckets = [
            (-np.inf, -20, "< -20%"),
            (-20, -10, "-20% to -10%"),
            (-10, 0, "-10% to 0%"),
            (0, 10, "0% to 10%"),
            (10, 20, "10% to 20%"),
            (20, np.inf, "> 20%"),
        ]

        total_periods = len(rolling)
        for lower, upper, label in buckets:
            row = {"bucket": label}
            for aid in asset_ids:
                name = names.get(aid, str(aid))
                if name in rolling.columns:
                    count = ((rolling[name] >= lower) & (rolling[name] < upper)).sum()
                    row[name] = (
                        float((count / total_periods) * 100)
                        if total_periods > 0
                        else 0.0
                    )
            dist_data.append(row)

        # Summary
        summary = []
        for aid in asset_ids:
            name = names.get(aid, str(aid))
            if name in rolling.columns:
                s = rolling[name]
                summary.append(
                    {
                        "asset": name,
                        "avg": float(s.mean()),
                        "median": float(s.median()),
                        "min": float(s.min()),
                        "max": float(s.max()),
                        "positive_pct": float((s > 0).mean() * 100),
                    }
                )

        result = {
            "series": series_records,
            "distribution": dist_data,
            "excess_return": excess_records,
            "summary": summary,
        }
        await AppCache.set("analysis", cache_key, result)
        return result

    async def get_metrics_for_projections(self, asset_ids: list[int]):
        cache_key = f"projections_{','.join(map(str, sorted(asset_ids)))}"
        cached = await AppCache.get("analysis", cache_key)
        if cached:
            return cached

        names = await self._get_asset_names(asset_ids)
        trading_days = config.annual_trading_days

        import asyncio

        tasks = [
            self.data_service.get_prices(
                aid, settings.earliest_fetch_date, date.today()
            )
            for aid in asset_ids
        ]
        df_results = await asyncio.gather(*tasks)

        results = []
        for aid, df in zip(asset_ids, df_results):
            if df.empty:
                continue

            name = names.get(aid, str(aid))
            df = df.rename(columns={"Price": name})
            n_days = len(df)
            if n_days < 2:
                continue

            total_ret = df[name].iloc[-1] / df[name].iloc[0]
            cagr = ((total_ret ** (trading_days / n_days)) - 1) * 100

            daily_ret = df[name].pct_change().dropna()
            vol = daily_ret.std() * np.sqrt(trading_days) * 100

            roll_max = df[name].cummax()
            dd = (df[name] - roll_max) / roll_max * 100
            max_dd = dd.min()

            rolling_6m = pd.DataFrame()
            if n_days > (trading_days // 2):
                rolling_6m = compute_rolling_returns(df, trading_days // 2) * 100

            mean_cagr = rolling_6m[name].mean() if not rolling_6m.empty else cagr
            if pd.isna(mean_cagr):
                mean_cagr = cagr

            results.append(
                {
                    "name": name,
                    "cagr": float(cagr) if not pd.isna(cagr) else 0.0,
                    "vol": float(vol) if not pd.isna(vol) else 0.0,
                    "maxDd": float(max_dd) if not pd.isna(max_dd) else 0.0,
                    "meanCagr": float(mean_cagr) if not pd.isna(mean_cagr) else 0.0,
                }
            )

        result = {"assets": results}
        await AppCache.set("analysis", cache_key, result)
        return result
