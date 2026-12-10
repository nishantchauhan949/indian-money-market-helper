import logging
from typing import Any, Optional
from cachetools import TTLCache
from app.config import settings

# In-memory caches structured to mimic a key-value store (like Valkey/Redis)
_analysis_cache = TTLCache(maxsize=256, ttl=settings.analysis_cache_ttl_seconds)
_amfi_cache = TTLCache(maxsize=4, ttl=settings.amfi_cache_ttl_seconds)


class AppCache:
    """
    Centralized caching interface.
    Designed with async methods to make it trivial to swap out for Valkey/Redis in the future.
    """

    @staticmethod
    async def get(namespace: str, key: str) -> Optional[Any]:
        full_key = f"{namespace}:{key}"

        if namespace == "analysis":
            if key in _analysis_cache:
                logging.info(f"CACHE HIT: {full_key}")
                return _analysis_cache[key]
            logging.info(f"CACHE MISS: {full_key} - Computing...")

        elif namespace == "amfi":
            if key in _amfi_cache:
                logging.info(f"CACHE HIT: {full_key}")
                return _amfi_cache[key]
            logging.info(f"CACHE MISS: {full_key} - Fetching from upstream...")

        return None

    @staticmethod
    async def set(namespace: str, key: str, value: Any) -> None:
        if namespace == "analysis":
            _analysis_cache[key] = value
        elif namespace == "amfi":
            _amfi_cache[key] = value

    @staticmethod
    async def clear_all() -> None:
        """Wipes all cached data. Useful during the daily incremental data fetch."""
        _analysis_cache.clear()
        _amfi_cache.clear()
        logging.info("CACHE CLEARED: All in-memory data wiped.")
