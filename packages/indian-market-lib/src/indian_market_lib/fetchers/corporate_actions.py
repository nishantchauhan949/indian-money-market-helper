import pandas as pd
import re
import logging


def fetch_corporate_actions(symbol: str) -> pd.DataFrame:
    """Fetch corporate actions for a given symbol. (Placeholder)"""
    pass


def apply_corporate_actions(
    df: pd.DataFrame, symbol: str, corp_actions_df: pd.DataFrame
) -> pd.DataFrame:
    """Adjust historical prices for bonuses and stock splits."""
    if corp_actions_df is None or corp_actions_df.empty:
        return df

    symbol_ca = corp_actions_df[corp_actions_df["symbol"] == symbol]
    if symbol_ca.empty:
        return df

    for _, row in symbol_ca.iterrows():
        subject = str(row["subject"]).lower()
        ex_date_str = str(row["exDate"])

        # Parse Ex-Date
        if ex_date_str == "-" or ex_date_str.lower() == "nan":
            continue

        try:
            ex_date = pd.to_datetime(ex_date_str, format="%d-%b-%Y")
        except (ValueError, TypeError):
            try:
                ex_date = pd.to_datetime(ex_date_str, format="mixed", dayfirst=True)
            except (ValueError, TypeError) as e:
                logging.warning(
                    f"Failed to parse corporate action date '{ex_date_str}' for {symbol}: {e}"
                )
                continue

        # Calculate Multiplier
        multiplier = 1.0
        if "bonus" in subject:
            match = re.search(r"(\d+)\s*:\s*(\d+)", subject)
            if match:
                a, b = float(match.group(1)), float(match.group(2))
                multiplier = b / (a + b)
        elif "split" in subject:
            match = re.search(
                r"from.*?(?:rs\.?|rupees)?\s*([\d\.]+).*?to.*?(?:rs\.?|rupees)?\s*([\d\.]+)",
                subject,
            )
            if match:
                old, new = float(match.group(1)), float(match.group(2))
                if old > 0:
                    multiplier = new / old

        if multiplier != 1.0:
            logging.info(
                f"Applying Corporate Action for {symbol}: '{row['subject']}' on {ex_date.date()} (Multiplier: {multiplier})"
            )
            mask = df.index < ex_date
            df.loc[mask, "ClosePrice"] = df.loc[mask, "ClosePrice"] * multiplier

    return df
