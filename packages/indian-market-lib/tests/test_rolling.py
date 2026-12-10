import pandas as pd
from indian_market_lib.analysis.rolling import compute_rolling_returns


def test_compute_rolling_returns():
    df = pd.DataFrame(
        {"Asset A": [100, 105, 110, 115, 120]},
        index=pd.date_range("2020-01-01", periods=5),
    )

    res = compute_rolling_returns(df, window_days=2)
    assert len(res) == 3
