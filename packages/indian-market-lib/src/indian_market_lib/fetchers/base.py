import time
import requests
import logging
from typing import Callable, Any
from indian_market_lib.config import config


def retry_with_backoff(
    func: Callable[..., Any], max_attempts: int = config.max_retries, *args, **kwargs
) -> Any:
    """Retry logic with exponential backoff for network calls."""
    for attempt in range(max_attempts):
        try:
            return func(**kwargs)
        except requests.exceptions.RequestException as e:
            if attempt == max_attempts - 1:
                raise ValueError(f"Failed after {max_attempts} attempts: {e}")
            logging.warning(
                f"Timeout/error, retrying ({attempt + 1}/{max_attempts})..."
            )
            time.sleep(2**attempt)
