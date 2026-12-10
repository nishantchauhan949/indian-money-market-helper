import pandas as pd
import time
import logging
from nselib import capital_market
from indian_market_lib.config import config
from .base import retry_with_backoff
from .corporate_actions import apply_corporate_actions


def fetch_nse_stock(
    symbol: str, start_date: str, end_date: str, corp_actions_df: pd.DataFrame = None
) -> pd.DataFrame:
    """Fetch historical stock price data using nselib."""
    start = pd.to_datetime(start_date, format="%d-%m-%Y")
    end = pd.to_datetime(end_date, format="%d-%m-%Y")
    dfs = []

    # Generate chunks backwards
    chunks = []
    current_end = end
    while current_end >= start:
        current_start = max(current_end - pd.Timedelta(days=100), start)
        chunks.append((current_start, current_end))
        current_end = current_start - pd.Timedelta(days=1)

    consecutive_empty = 0
    for idx, (chunk_start, chunk_end) in enumerate(chunks):
        s_str = chunk_start.strftime("%d-%m-%Y")
        e_str = chunk_end.strftime("%d-%m-%Y")

        logging.info(
            f"Fetching STOCK data for '{symbol}' ({s_str} to {e_str}) via nselib"
        )

        def _fetch_chunk():
            res = capital_market.price_volume_and_deliverable_position_data(
                symbol=symbol, from_date=s_str, to_date=e_str
            )
            if res is None or res.empty:
                raise ValueError("Empty response from nselib")
            return res

        df = None
        try:
            df = retry_with_backoff(_fetch_chunk)
        except Exception as e:
            logging.debug(
                f"STOCK '{symbol}' chunk ({s_str} to {e_str}) empty or failed: {e}"
            )

        if df is not None and not df.empty:
            dfs.append(df)
            consecutive_empty = 0
        else:
            consecutive_empty += 1
            if consecutive_empty >= 3:
                logging.info(
                    f"Hit 3 consecutive empty chunks for STOCK '{symbol}'. "
                    f"Assuming listing date reached. Stopping historical queries."
                )
                break

        time.sleep(config.request_delay_seconds)

    if not dfs:
        logging.info(
            f"No data found for STOCK '{symbol}' between {start_date} and {end_date} (likely weekend/holiday)."
        )
        df_empty = pd.DataFrame(columns=["Price"])
        df_empty.index.name = "Date"
        return df_empty

    df = pd.concat(dfs, ignore_index=True)
    df["Date"] = pd.to_datetime(df["Date"], format="%d-%b-%Y", errors="coerce")
    if df["Date"].isna().any():
        df["Date"] = pd.to_datetime(df["Date"], format="mixed", dayfirst=True)

    df["ClosePrice"] = pd.to_numeric(
        df["ClosePrice"].astype(str).str.replace(",", ""), errors="coerce"
    )

    df = df.dropna(subset=["Date"])
    df = df.set_index("Date").sort_index()
    df = df[~df.index.duplicated(keep="last")]
    df = df.loc[start:end]

    # Apply corporate actions BEFORE returning
    if corp_actions_df is not None:
        df = apply_corporate_actions(df, symbol, corp_actions_df)

    return df[["ClosePrice"]].rename(columns={"ClosePrice": "Price"})
