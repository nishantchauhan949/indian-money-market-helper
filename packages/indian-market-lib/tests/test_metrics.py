import pandas as pd
from indian_market_lib.analysis.metrics import calculate_metrics


def test_calculate_metrics():
    df_combined = pd.DataFrame({"Asset A": [100, 105, 110], "Bench": [100, 102, 104]})
    df_normalized = df_combined.copy()

    res = calculate_metrics(df_combined, df_normalized, "Bench")
    assert len(res) == 2
