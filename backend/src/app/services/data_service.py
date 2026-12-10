import logging
import re
from datetime import date, timedelta, datetime
import pandas as pd
import asyncio
from sqlalchemy import select, delete, update
from sqlalchemy.dialects.sqlite import insert

from app.models.asset import Asset
from app.models.price import Price
from app.models.corporate_action import CorporateAction
from app.config import settings
from app.cache import AppCache

from indian_market_lib.fetchers import (
    fetch_nse_stock,
    fetch_nse_index,
    fetch_mutual_fund,
)

logger = logging.getLogger(__name__)

# Nippon India / Reliance BeES ETFs known 10:1 split on 2019-12-19 (Excluding LIQUIDBEES which is fixed NAV ~1000)
KNOWN_ETF_SPLITS = [
    {
        "symbols": [
            "NIFTYBEES",
            "BANKBEES",
            "GOLDBEES",
            "ITBEES",
            "JUNIORBEES",
            "NETFIT",
            "AUTOBEES",
            "PHARMABEES",
            "PSUBNKBEES",
            "INFRABEES",
            "CPSEETF",
            "MOM100",
            "CPSE",
            "SETFGOLD",
        ],
        "ex_date": date(2019, 12, 19),
        "action_type": "SPLIT",
        "subject_text": "Sub-Division of Face Value from Rs 10/- to Re 1/-",
        "multiplier": 10.0,
    }
]


def parse_corporate_action(subject: str):
    sub = subject.upper()
    multiplier = 1.0
    action_types = []

    if (
        "SPLIT" in sub
        or "SUB-DIVISION" in sub
        or "SUB DIVISION" in sub
        or "FACE VALUE" in sub
    ):
        action_types.append("SPLIT")
        m = re.search(
            r"FROM\s+(?:RS\.?|RE\.?)\s*(\d+(?:\.\d+)?)\/?-?\s+(?:PER\s+SHARE\s+)?TO\s+(?:RS\.?|RE\.?)\s*(\d+(?:\.\d+)?)\/?-?",
            sub,
        )
        if m:
            from_fv = float(m.group(1))
            to_fv = float(m.group(2))
            if to_fv > 0 and from_fv > to_fv:
                multiplier *= from_fv / to_fv
        else:
            m2 = re.search(r"(\d+)\s*[:\-[TO\s]+]\s*(\d+)", sub)
            if m2:
                num = float(m2.group(1))
                den = float(m2.group(2))
                if den > 0 and num > den:
                    multiplier *= num / den

    if "BONUS" in sub:
        action_types.append("BONUS")
        m = re.search(r"BONUS[^\d]*(\d+)\s*[:\-]\s*(\d+)", sub)
        if m:
            b_num = float(m.group(1))
            b_den = float(m.group(2))
            if b_den > 0:
                multiplier *= 1.0 + (b_num / b_den)

    action_type = " / ".join(action_types) if action_types else None
    return action_type, multiplier


def auto_detect_splits_from_prices(prices_rows: list) -> list:
    """Automagically detects unannounced stock/ETF splits and bonus issues from raw price feeds."""
    if not prices_rows or len(prices_rows) < 2:
        return []

    sorted_prices = sorted(prices_rows, key=lambda p: p.date)
    detected = []

    for i in range(1, len(sorted_prices)):
        prev_p = sorted_prices[i - 1].raw_close_price
        curr_p = sorted_prices[i].raw_close_price

        if not prev_p or not curr_p or curr_p <= 0:
            continue

        ratio = prev_p / curr_p
        if ratio < 1.4:
            continue

        mult = None
        if 8.0 <= ratio <= 12.0:
            mult = 10.0
        elif 4.2 <= ratio <= 5.8:
            mult = 5.0
        elif 3.5 <= ratio <= 4.2:
            mult = 4.0
        elif 2.5 <= ratio <= 3.5:
            mult = 3.0
        elif 1.75 <= ratio <= 2.5:
            mult = 2.0
        elif 1.4 <= ratio <= 1.65:
            mult = 1.5

        if mult:
            ex_d = sorted_prices[i].date
            detected.append(
                {
                    "ex_date": ex_d,
                    "action_type": "AUTO_SPLIT",
                    "subject_text": f"Auto-detected split/bonus ratio {mult:g}:1",
                    "multiplier": mult,
                }
            )

    return detected


class DataService:
    """Fetch-or-cache data management. DB is source of truth."""

    def __init__(self, session):
        self.session = session

    async def clear_all_data(self) -> None:
        await self.session.execute(delete(Price))
        await self.session.execute(delete(CorporateAction))
        await self.session.execute(
            update(Asset).values(data_start_date=None, data_end_date=None)
        )
        await self.session.commit()

    async def sync_corporate_actions_for_asset(self, asset: Asset) -> None:
        """Fetches and stores corporate actions for an asset from nselib, registries, and automagic detection."""
        if asset.asset_type not in ["STOCK", "ETF"]:
            return

        actions_to_store = []
        identifier_upper = asset.identifier.upper()

        # 1. Check known ETF splits registry
        for known in KNOWN_ETF_SPLITS:
            if any(sym in identifier_upper for sym in known["symbols"]):
                actions_to_store.append(
                    {
                        "asset_id": asset.id,
                        "ex_date": known["ex_date"],
                        "action_type": known["action_type"],
                        "subject_text": known["subject_text"],
                        "multiplier": known["multiplier"],
                    }
                )

        # 2. Fetch official corporate actions from nselib for stocks
        if asset.asset_type == "STOCK":
            try:
                from nselib import capital_market as cm

                df = await asyncio.to_thread(
                    cm.corporate_actions_for_equity,
                    from_date="01-01-2005",
                    to_date=date.today().strftime("%d-%m-%Y"),
                )
                if df is not None and not df.empty and "symbol" in df:
                    stock_actions = df[
                        df["symbol"].astype(str).str.upper() == identifier_upper
                    ]
                    for _, row in stock_actions.iterrows():
                        subj = str(row.get("subject", ""))
                        ex_date_str = str(row.get("exDate", ""))

                        atype, mult = parse_corporate_action(subj)
                        if atype and mult > 1.0:
                            try:
                                ex_d = datetime.strptime(ex_date_str, "%d-%b-%Y").date()
                                actions_to_store.append(
                                    {
                                        "asset_id": asset.id,
                                        "ex_date": ex_d,
                                        "action_type": atype,
                                        "subject_text": subj,
                                        "multiplier": mult,
                                    }
                                )
                            except Exception:
                                pass
            except Exception as e:
                logger.warning(
                    f"Error fetching corporate actions for {asset.identifier}: {e}"
                )

        # 3. Automagic Corporate Action Detection (only for dates not already covered by official actions)
        official_dates = set(item["ex_date"] for item in actions_to_store)

        price_res = await self.session.execute(
            select(Price).where(Price.asset_id == asset.id).order_by(Price.date)
        )
        price_rows = price_res.scalars().all()
        auto_detected = auto_detect_splits_from_prices(price_rows)
        for item in auto_detected:
            if item["ex_date"] not in official_dates:
                item["asset_id"] = asset.id
                actions_to_store.append(item)

        # 4. Store unique corporate actions into corporate_actions table (deduplicating by ex_date)
        existing_res = await self.session.execute(
            select(CorporateAction.ex_date).where(CorporateAction.asset_id == asset.id)
        )
        existing_dates = set(row.ex_date for row in existing_res.all())

        new_items = []
        for item in actions_to_store:
            if item["ex_date"] not in existing_dates:
                existing_dates.add(item["ex_date"])
                new_items.append(item)

        if new_items:
            for item in new_items:
                stmt = insert(CorporateAction).values(item)
                await self.session.execute(stmt)
            await self.session.commit()

    async def apply_corporate_actions(self, asset_id: int) -> None:
        """Applies split/bonus multipliers to Price.close_price for dates prior to ex_date."""
        asset = await self.session.get(Asset, asset_id)
        if not asset or asset.asset_type not in ["STOCK", "ETF"]:
            return

        await self.sync_corporate_actions_for_asset(asset)

        res = await self.session.execute(
            select(CorporateAction)
            .where(CorporateAction.asset_id == asset_id)
            .order_by(CorporateAction.ex_date.desc())
        )
        all_actions = res.scalars().all()

        if not all_actions:
            await self.session.execute(
                update(Price)
                .where(Price.asset_id == asset_id)
                .values(close_price=Price.raw_close_price)
            )
            await self.session.commit()
            return

        actions = []
        seen_dates = set()
        all_actions_sorted = sorted(
            all_actions,
            key=lambda a: (a.ex_date, 1 if a.action_type == "AUTO_SPLIT" else 0),
            reverse=True,
        )
        for act in all_actions_sorted:
            if act.ex_date not in seen_dates:
                seen_dates.add(act.ex_date)
                actions.append(act)

        price_res = await self.session.execute(
            select(Price).where(Price.asset_id == asset_id).order_by(Price.date)
        )
        prices = price_res.scalars().all()
        if not prices:
            return

        for p in prices:
            cum_mult = 1.0
            for action in actions:
                if p.date < action.ex_date:
                    cum_mult *= action.multiplier

            if p.raw_close_price is not None:
                p.close_price = round(float(p.raw_close_price) / cum_mult, 4)

        await self.session.commit()

    async def _fetch_from_upstream(
        self, asset: Asset, start_date: date, end_date: date
    ) -> pd.DataFrame:
        start_str = start_date.strftime("%d-%m-%Y")
        end_str = end_date.strftime("%d-%m-%Y")

        if asset.asset_type in ["STOCK", "ETF"]:
            return await asyncio.to_thread(
                fetch_nse_stock, asset.identifier, start_str, end_str
            )
        elif asset.asset_type == "INDEX":
            return await asyncio.to_thread(
                fetch_nse_index, asset.identifier, start_str, end_str
            )
        elif asset.asset_type == "MUTUAL_FUND":
            df, _ = await asyncio.to_thread(
                fetch_mutual_fund, asset.identifier, start_str, end_str
            )
            return df
        else:
            return pd.DataFrame()

    async def _store_prices(self, asset_id: int, prices_df: pd.DataFrame) -> None:
        if prices_df is None or prices_df.empty:
            return

        records = []
        df_reset = prices_df.rename_axis("standardized_date").reset_index()
        dict_records = df_reset.to_dict("records")

        for row in dict_records:
            idx = row["standardized_date"]
            if pd.isna(idx):
                continue

            date_val = (
                idx.date()
                if isinstance(idx, pd.Timestamp)
                else pd.to_datetime(idx).date()
            )
            price_val = float(row.get("Price", row.get("close", 0.0)))

            if pd.isna(price_val) or pd.isna(date_val):
                continue

            record = {
                "asset_id": asset_id,
                "date": date_val,
                "close_price": price_val,
                "raw_close_price": price_val,
                "open_price": float(row.get("open"))
                if not pd.isna(row.get("open"))
                else None,
                "high_price": float(row.get("high"))
                if not pd.isna(row.get("high"))
                else None,
                "low_price": float(row.get("low"))
                if not pd.isna(row.get("low"))
                else None,
                "volume": float(row.get("volume"))
                if not pd.isna(row.get("volume"))
                else None,
            }
            records.append(record)

        if not records:
            return

        chunk_size = 1000
        for i in range(0, len(records), chunk_size):
            chunk = records[i : i + chunk_size]
            stmt = (
                insert(Price)
                .values(chunk)
                .on_conflict_do_nothing(index_elements=["asset_id", "date"])
            )
            await self.session.execute(stmt)
        await self.session.commit()

        await self.apply_corporate_actions(asset_id)

    async def _update_asset_date_range(
        self, asset_id: int, prices_df: pd.DataFrame
    ) -> None:
        asset = await self.session.get(Asset, asset_id)
        if not asset:
            return

        # Always update last_fetched_at to avoid repeating redundant API fetches
        asset.last_fetched_at = datetime.now()

        if prices_df is not None and not prices_df.empty:
            new_min_date = pd.to_datetime(prices_df.index.min()).date()
            new_max_date = pd.to_datetime(prices_df.index.max()).date()

            if asset.data_start_date is None or asset.data_end_date is None:
                asset.data_start_date = new_min_date
                asset.data_end_date = new_max_date
            else:
                asset.data_start_date = min(asset.data_start_date, new_min_date)
                asset.data_end_date = max(asset.data_end_date, new_max_date)

        await self.session.commit()

    async def ensure_asset_data(
        self, asset_id: int, start_date: date, end_date: date
    ) -> None:
        asset = await self.session.get(Asset, asset_id)
        if not asset:
            return

        if asset.last_fetched_at:
            elapsed = (datetime.now() - asset.last_fetched_at).total_seconds()
            if elapsed < settings.amfi_cache_ttl_seconds:
                return

        if asset.data_end_date is None or asset.data_start_date is None:
            prices_df = await self._fetch_from_upstream(asset, start_date, end_date)
            await self._store_prices(asset_id, prices_df)
            await self._update_asset_date_range(asset_id, prices_df)
            return

        if start_date < asset.data_start_date:
            gap_end = asset.data_start_date - timedelta(days=1)
            prices_df_old = await self._fetch_from_upstream(asset, start_date, gap_end)
            await self._store_prices(asset_id, prices_df_old)
            await self._update_asset_date_range(asset_id, prices_df_old)

        if end_date > asset.data_end_date:
            gap_start = asset.data_end_date + timedelta(days=1)
            prices_df_new = await self._fetch_from_upstream(asset, gap_start, end_date)
            await self._store_prices(asset_id, prices_df_new)
            await self._update_asset_date_range(asset_id, prices_df_new)

    async def get_prices(
        self, asset_id: int, start_date: date, end_date: date
    ) -> pd.DataFrame:
        await self.ensure_asset_data(asset_id, start_date, end_date)

        result = await self.session.execute(
            select(Price.date, Price.close_price)
            .where(Price.asset_id == asset_id)
            .where(Price.date >= start_date)
            .where(Price.date <= end_date)
            .order_by(Price.date)
        )
        rows = result.all()
        if not rows:
            return pd.DataFrame()

        df = pd.DataFrame(rows, columns=["date", "Price"])
        df["date"] = pd.to_datetime(df["date"])
        df.set_index("date", inplace=True)
        return df

    async def refetch_specific_assets(
        self, asset_ids: list[int], progress_callback=None
    ) -> list:
        """Purges stored price/corporate action data for specific assets and refetches from inception."""
        logger.info(f"refetch_specific_assets called for asset_ids: {asset_ids}")
        if not asset_ids:
            return []

        # 1. Purge prices & corporate actions for specified asset_ids
        await self.session.execute(delete(Price).where(Price.asset_id.in_(asset_ids)))
        await self.session.execute(
            delete(CorporateAction).where(CorporateAction.asset_id.in_(asset_ids))
        )
        await self.session.execute(
            update(Asset)
            .where(Asset.id.in_(asset_ids))
            .values(data_start_date=None, data_end_date=None, last_fetched_at=None)
        )
        await self.session.commit()

        # 2. Re-fetch selected assets from settings.earliest_fetch_date to today
        res_assets = await self.session.execute(
            select(Asset).where(Asset.id.in_(asset_ids))
        )
        target_assets = res_assets.scalars().all()

        today = date.today()
        total = len(target_assets)
        fetched = 0
        results = []

        sem = asyncio.Semaphore(5)

        async def fetch_one(asset):
            nonlocal fetched
            try:
                async with sem:
                    prices_df = await self._fetch_from_upstream(
                        asset, settings.earliest_fetch_date, today
                    )
                await self._store_prices(asset.id, prices_df)
                await self._update_asset_date_range(asset.id, prices_df)
                res = {
                    "id": asset.id,
                    "new_rows": len(prices_df) if not prices_df.empty else 0,
                }
            except Exception as e:
                logger.error(f"Error refetching asset {asset.identifier}: {e}")
                res = {"id": asset.id, "error": str(e)}

            fetched += 1
            if progress_callback:
                progress_callback(fetched, total, 0)
            return res

        tasks = [fetch_one(a) for a in target_assets]
        results = await asyncio.gather(*tasks)

        # 3. Clear analysis cache to ensure fresh calculations
        await AppCache.clear_all()

        return results

    async def refresh_all_tracked(self, progress_callback=None) -> list:
        logger.info("refresh_all_tracked called")

        result = await self.session.execute(select(Asset))
        assets = result.scalars().all()

        today = date.today()
        results = []
        total = len(assets)
        fetched = 0

        sem = asyncio.Semaphore(5)

        async def fetch_and_store(asset):
            nonlocal fetched
            if asset.data_end_date and asset.data_end_date >= today:
                res = {"id": asset.id, "skipped": True}
            else:
                gap_start = (
                    (asset.data_end_date + timedelta(days=1))
                    if asset.data_end_date
                    else settings.earliest_fetch_date
                )
                try:
                    async with sem:
                        prices_df = await self._fetch_from_upstream(
                            asset, gap_start, today
                        )
                    await self._store_prices(asset.id, prices_df)
                    await self._update_asset_date_range(asset.id, prices_df)
                    res = {
                        "id": asset.id,
                        "new_rows": len(prices_df) if not prices_df.empty else 0,
                    }
                except Exception as e:
                    logger.error(f"Error fetching {asset.identifier}: {e}")
                    res = {"id": asset.id, "error": str(e)}

            fetched += 1
            if progress_callback:
                progress_callback(fetched, total, 0)
            return res

        tasks = [fetch_and_store(a) for a in assets]
        results = await asyncio.gather(*tasks)

        return results
