__version__ = "0.1.0"

from indian_market_lib.fetchers import (
    fetch_nse_stock,
    fetch_nse_index,
    fetch_mutual_fund,
    fetch_corporate_actions,
    apply_corporate_actions,
)
from indian_market_lib.analysis import (
    calculate_metrics,
    compute_rolling_returns,
    compute_calendar_rolling,
    compute_correlation_matrix,
    calculate_wealth_projections,
)
from indian_market_lib.resolution import (
    find_scheme_code_exact,
    search_mutual_fund,
    normalize_index_name,
)

__all__ = [
    "fetch_nse_stock",
    "fetch_nse_index",
    "fetch_mutual_fund",
    "fetch_corporate_actions",
    "apply_corporate_actions",
    "calculate_metrics",
    "compute_rolling_returns",
    "compute_calendar_rolling",
    "compute_correlation_matrix",
    "calculate_wealth_projections",
    "find_scheme_code_exact",
    "search_mutual_fund",
    "normalize_index_name",
]
