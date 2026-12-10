import pandas as pd
import requests
import time
import logging
from .base import retry_with_backoff
from indian_market_lib.config import config


def fetch_mutual_fund(
    scheme_code: str, start_date: str, end_date: str
) -> tuple[pd.DataFrame, str]:
    """Fetch mutual fund NAV using mfapi.in REST API."""
    logging.info(f"Fetching MUTUAL FUND data for scheme '{scheme_code}' via mfapi.in")
    url = f"{config.mfapi_base_url}/{scheme_code}"

    def _do_request():
        response = requests.get(url, timeout=config.request_timeout)
        response.raise_for_status()
        return response.json()

    data = retry_with_backoff(_do_request)
    time.sleep(config.request_delay_seconds)

    if not data or not data.get("data"):
        logging.warning(
            f"No data found for MUTUAL FUND scheme '{scheme_code}' between {start_date} and {end_date}."
        )
        df_empty = pd.DataFrame(columns=["Price"])
        df_empty.index.name = "Date"
        return df_empty, str(scheme_code)

    df = pd.DataFrame(data["data"])
    df["Date"] = pd.to_datetime(df["date"], format="%d-%m-%Y")
    df["Price"] = pd.to_numeric(df["nav"], errors="coerce")

    df = df.set_index("Date").sort_index()
    start = pd.to_datetime(start_date, format="%d-%m-%Y")
    end = pd.to_datetime(end_date, format="%d-%m-%Y")
    df = df.loc[start:end]

    scheme_name = data.get("meta", {}).get("scheme_name", str(scheme_code))
    return df[["Price"]], scheme_name
