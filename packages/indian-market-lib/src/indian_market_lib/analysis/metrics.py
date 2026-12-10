import pandas as pd
import numpy as np

from indian_market_lib.config import config


def calculate_metrics(
    df_combined: pd.DataFrame,
    df_normalized: pd.DataFrame,
    benchmark_col: str,
    risk_free_rate: float = None,
    annual_trading_days: int = None,
) -> pd.DataFrame:
    """Calculate core point-to-point performance and risk metrics."""
    risk_free_rate = (
        risk_free_rate if risk_free_rate is not None else config.risk_free_rate
    )
    annual_trading_days = (
        annual_trading_days
        if annual_trading_days is not None
        else config.annual_trading_days
    )

    metrics = []
    # Dropna calculates returns only for the overlapping period where ALL assets exist
    daily_returns = df_combined.pct_change().dropna()

    for col in df_combined.columns:
        n_trading_days = df_combined[col].count()
        total_return = df_normalized[col].iloc[-1] - 100.0
        cagr = (
            (
                (df_normalized[col].iloc[-1] / 100.0)
                ** (annual_trading_days / n_trading_days)
                - 1
            )
            * 100
            if n_trading_days > 0
            else 0
        )
        vol = daily_returns[col].std() * np.sqrt(annual_trading_days) * 100

        roll_max = df_combined[col].cummax()
        drawdown = (df_combined[col] - roll_max) / roll_max
        max_dd = drawdown.min() * 100

        if col == benchmark_col:
            beta = 1.0
        else:
            if daily_returns[benchmark_col].var() != 0:
                cov = daily_returns[col].cov(daily_returns[benchmark_col])
                var = daily_returns[benchmark_col].var()
                beta = cov / var
            else:
                beta = np.nan

        sharpe = (cagr - risk_free_rate) / vol if vol > 0 else np.nan

        metrics.append(
            {
                "Asset Name & Type": col,
                "Total Return (%)": f"{total_return:.2f}%",
                "CAGR (%)": f"{cagr:.2f}%",
                "Volatility (%)": f"{vol:.2f}%",
                "Max Drawdown (%)": f"{max_dd:.2f}%",
                "Sharpe Ratio": f"{sharpe:.2f}",
                "Beta (\u03b2)": round(beta, 2),
            }
        )

    return pd.DataFrame(metrics)
