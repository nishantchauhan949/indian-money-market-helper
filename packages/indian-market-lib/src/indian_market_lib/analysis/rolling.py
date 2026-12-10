import pandas as pd

from indian_market_lib.config import config


def compute_rolling_returns(
    df_combined: pd.DataFrame, window_days: int, annual_trading_days: int = None
) -> pd.DataFrame:
    """Computes a continuous rolling CAGR return dataframe for the specified trading-day window."""
    annual_trading_days = (
        annual_trading_days
        if annual_trading_days is not None
        else config.annual_trading_days
    )
    rolling_returns = (df_combined / df_combined.shift(window_days)) ** (
        annual_trading_days / window_days
    ) - 1
    return rolling_returns.dropna()


def compute_calendar_rolling(
    nav_df: pd.DataFrame, years: float, max_slippage_days: int = 10
) -> pd.Series:
    """
    For every date t in nav_df, compute the annualised CAGR from t to
    t + `years` years, using the nearest available NAV on/after the target
    date (handles non-trading days). Returns a Series indexed by start date.
    nav_df should have 'date' and 'nav' columns.
    """
    nav_series = nav_df.set_index("date")["nav"]
    nav_series = nav_series[~nav_series.index.duplicated(keep="last")]

    dates = nav_series.index
    offset = (
        pd.DateOffset(years=years)
        if years == int(years)
        else pd.Timedelta(days=int(years * 365.25))
    )

    results = {}
    for start_date in dates:
        target_date = start_date + offset
        if target_date > dates[-1]:
            break  # not enough forward history left
        future_slice = nav_series.loc[nav_series.index >= target_date]
        if future_slice.empty:
            continue
        end_date = future_slice.index[0]
        if (end_date - target_date).days > max_slippage_days:
            continue
        start_nav = nav_series.loc[start_date]
        end_nav = future_slice.iloc[0]
        results[start_date] = (end_nav / start_nav) ** (1 / years) - 1

    return pd.Series(results, name=f"{years}Y_rolling_cagr")
