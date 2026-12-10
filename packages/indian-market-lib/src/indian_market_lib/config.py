import os
from dataclasses import dataclass


@dataclass
class LibConfig:
    # API endpoints
    mfapi_base_url: str = os.environ.get("MFAPI_BASE_URL", "https://api.mfapi.in/mf")

    # Network settings
    request_delay_seconds: float = float(os.environ.get("REQUEST_DELAY_SECONDS", "0.4"))
    request_timeout: float = float(os.environ.get("REQUEST_TIMEOUT", "30.0"))
    max_retries: int = int(os.environ.get("MAX_RETRIES", "3"))

    # Analysis defaults
    risk_free_rate: float = float(os.environ.get("RISK_FREE_RATE", "6.5"))
    annual_trading_days: int = int(os.environ.get("ANNUAL_TRADING_DAYS", "252"))


config = LibConfig()
