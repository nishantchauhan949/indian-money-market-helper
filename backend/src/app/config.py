from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from typing import List
from datetime import date


class Settings(BaseSettings):
    database_url: str = Field(default="sqlite+aiosqlite:///./data/data.db")
    cors_origins: List[str] = Field(default=["*"])
    data_refresh_hour: int = Field(default=16)
    data_refresh_minute: int = Field(default=30)
    request_delay_seconds: float = Field(default=0.4)
    workers: int = Field(default=1)
    debug: bool = Field(default=False)
    risk_free_rate: float = Field(default=6.5)
    amfi_nav_url: str = Field(default="https://portal.amfiindia.com/spages/NAVAll.txt")
    mfapi_base_url: str = Field(default="https://api.mfapi.in/mf")
    analysis_cache_ttl_seconds: int = Field(default=21600)  # 6 hours
    amfi_cache_ttl_seconds: int = Field(default=43200)  # 12 hours
    earliest_fetch_date: date = Field(default=date(1970, 1, 1))
    app_version: str = Field(default="dev")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
