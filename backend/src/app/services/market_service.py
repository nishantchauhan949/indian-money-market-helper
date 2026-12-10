import logging


class MarketService:
    def __init__(self):
        pass

    def get_market_overview(self) -> dict:
        result = {
            "indices": [],
            "breadth": {"advances": 0, "declines": 0, "unchanged": 0},
            "topGainers": [],
            "topLosers": [],
        }
        try:
            from nselib import capital_market

            # Fetch indices
            try:
                indices_df = capital_market.market_watch_all_indices()
                if not indices_df.empty:
                    # Filter for major indices
                    target_indices = [
                        "NIFTY 50",
                        "NIFTY BANK",
                        "NIFTY FIN SERVICE",
                        "INDIA VIX",
                        "NIFTY MIDCAP 100",
                        "NIFTY SMLCAP 100",
                        "NIFTY NEXT 50",
                        "NIFTY 500",
                    ]
                    filtered_df = indices_df[
                        indices_df["indexSymbol"].isin(target_indices)
                    ]

                    mapped_indices = []
                    # Ensure order
                    for target in target_indices:
                        row_df = filtered_df[filtered_df["indexSymbol"] == target]
                        if not row_df.empty:
                            row = row_df.iloc[0]
                            mapped_indices.append(
                                {
                                    "name": row.get("indexSymbol") or row.get("index"),
                                    "level": float(row.get("last", 0) or 0),
                                    "change": float(row.get("variation", 0) or 0),
                                    "changePct": float(
                                        row.get("percentChange", 0) or 0
                                    ),
                                }
                            )
                    result["indices"] = mapped_indices

                    # Try to extract breadth from NIFTY 50
                    nifty_row = indices_df[indices_df["indexSymbol"] == "NIFTY 50"]
                    if not nifty_row.empty:
                        row = nifty_row.iloc[0]
                        result["breadth"] = {
                            "advances": int(row.get("advances", 0) or 0),
                            "declines": int(row.get("declines", 0) or 0),
                            "unchanged": int(row.get("unchanged", 0) or 0),
                        }
            except Exception as e:
                logging.warning(f"Failed to fetch indices: {e}")

            # Fetch gainers
            try:
                gainers_df = capital_market.top_gainers_or_losers(to_get="gainers")
                if not gainers_df.empty:
                    mapped_gainers = []
                    for _, row in gainers_df.head(5).iterrows():
                        mapped_gainers.append(
                            {
                                "symbol": row.get("symbol", ""),
                                "name": row.get("symbol", ""),
                                "price": float(row.get("ltp", 0) or 0),
                                "changePct": float(row.get("perChange", 0) or 0),
                            }
                        )
                    result["topGainers"] = mapped_gainers
            except Exception as e:
                logging.warning(f"Failed to fetch gainers: {e}")

            # Fetch losers (using 'loosers' due to nselib typo)
            try:
                losers_df = capital_market.top_gainers_or_losers(to_get="loosers")
                if not losers_df.empty:
                    mapped_losers = []
                    for _, row in losers_df.head(5).iterrows():
                        mapped_losers.append(
                            {
                                "symbol": row.get("symbol", ""),
                                "name": row.get("symbol", ""),
                                "price": float(row.get("ltp", 0) or 0),
                                "changePct": float(row.get("perChange", 0) or 0),
                            }
                        )
                    result["topLosers"] = mapped_losers
            except Exception as e:
                logging.warning(f"Failed to fetch losers: {e}")

        except Exception as e:
            logging.error(f"Error in market service: {e}")

        return result
