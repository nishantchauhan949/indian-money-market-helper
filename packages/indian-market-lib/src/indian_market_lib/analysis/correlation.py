import pandas as pd


def compute_correlation_matrix(df_combined: pd.DataFrame) -> pd.DataFrame:
    """Compute correlation matrix from a dataframe of prices."""
    daily_returns = df_combined.pct_change().dropna()
    return daily_returns.corr()
