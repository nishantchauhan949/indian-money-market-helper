import httpx
import logging
from typing import List, Dict, Any, Optional
from datetime import date, timedelta
import pandas as pd
from sqlalchemy import select, or_, and_
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from app.config import settings
from app.models.asset import Asset
from app.models.price import Price
from app.models.discovery import (
    DiscoveryMF,
    DiscoveryStock,
    DiscoveryIndex,
    DiscoveryETF,
)


def extract_etf_fund_house(name: str, symbol: str) -> str:
    name_upper = name.upper()
    sym_upper = symbol.upper()

    if (
        "NIP" in name_upper
        or "NIPPON" in name_upper
        or "BEES" in sym_upper
        or "BFAM" in name_upper
        or "RELCAP" in name_upper
    ):
        return "Nippon India Mutual Fund"
    elif "HDFC" in name_upper or "HDFC" in sym_upper:
        return "HDFC Mutual Fund"
    elif "ICICI" in name_upper or "ICICI" in sym_upper or "IPRU" in name_upper:
        return "ICICI Prudential Mutual Fund"
    elif "SBI" in name_upper or "SBI" in sym_upper:
        return "SBI Mutual Fund"
    elif "AXIS" in name_upper or "AXIS" in sym_upper:
        return "Axis Mutual Fund"
    elif "KOTAK" in name_upper or "KOTAK" in sym_upper:
        return "Kotak Mutual Fund"
    elif (
        "ABSL" in name_upper
        or "BIRLA" in name_upper
        or "ADITYA" in name_upper
        or "BSL" in sym_upper
    ):
        return "Aditya Birla Sun Life Mutual Fund"
    elif "DSP" in name_upper or "DSP" in sym_upper:
        return "DSP Mutual Fund"
    elif "EDEL" in name_upper or "EBB" in name_upper or "BHARATBOND" in name_upper:
        return "Edelweiss Mutual Fund"
    elif "MIRAE" in name_upper or "MA" in sym_upper or "MAESGETF" in name_upper:
        return "Mirae Asset Mutual Fund"
    elif "UTI" in name_upper or "UTI" in sym_upper:
        return "UTI Mutual Fund"
    elif "MOTILAL" in name_upper or "MOM" in sym_upper:
        return "Motilal Oswal Mutual Fund"
    elif "INVESCO" in name_upper or "IVZ" in sym_upper:
        return "Invesco Mutual Fund"
    elif "LIC" in name_upper or "LIC" in sym_upper:
        return "LIC Mutual Fund"
    elif "BARODA" in name_upper or "BNP" in name_upper:
        return "Baroda BNP Paribas Mutual Fund"
    elif "QUANTUM" in name_upper:
        return "Quantum Mutual Fund"
    elif "TATA" in name_upper:
        return "Tata Mutual Fund"
    elif "CPSE" in name_upper or "CPSE" in sym_upper:
        return "Nippon India Mutual Fund"
    else:
        parts = name.split("-")[0].split()[0]
        return parts.title() if len(parts) > 3 else parts.upper()


class ScreenerService:
    def __init__(self, session):
        self.amfi_nav_url = settings.amfi_nav_url
        self.session = session

    # ==================== SYNC METHODS ====================

    async def sync_mfs(self) -> int:
        """Fetch static scheme details from AMFI (portal.amfi) and upsert into discovery_mfs."""
        try:
            async with httpx.AsyncClient(follow_redirects=True) as client:
                resp = await client.get(self.amfi_nav_url, timeout=30.0)
            resp.raise_for_status()

            schemes = []
            current_scheme_type = "Open Ended"
            current_category = "Unknown Category"
            current_fund_house = "Unknown Fund House"

            for line in resp.text.split("\n"):
                line = line.strip()
                if not line:
                    continue
                if ";" not in line:
                    if "(" in line and ")" in line:
                        parts = line.split("(")
                        current_scheme_type = parts[0].strip()
                        current_category = parts[1].replace(")", "").strip()
                    else:
                        current_fund_house = line
                    continue

                parts = line.split(";")
                if len(parts) >= 6 and parts[0].isdigit():
                    schemes.append(
                        {
                            "identifier": parts[0],
                            "name": parts[3],
                            "fund_house": current_fund_house,
                            "category": current_category,
                            "scheme_type": current_scheme_type,
                        }
                    )

            if not schemes:
                return 0

            batch_size = 500
            count = 0
            for i in range(0, len(schemes), batch_size):
                batch = schemes[i : i + batch_size]
                stmt = sqlite_insert(DiscoveryMF).values(batch)
                stmt = stmt.on_conflict_do_update(
                    index_elements=["identifier"],
                    set_={
                        "name": stmt.excluded.name,
                        "fund_house": stmt.excluded.fund_house,
                        "category": stmt.excluded.category,
                        "scheme_type": stmt.excluded.scheme_type,
                    },
                )
                await self.session.execute(stmt)
                count += len(batch)

            await self.session.commit()
            logging.info(f"Synced {count} Mutual Funds into discovery_mfs")
            return count
        except Exception as e:
            await self.session.rollback()
            logging.error(f"Error syncing Mutual Funds: {e}")
            raise

    async def sync_stocks(self) -> int:
        """Fetch stocks from nselib, tag market cap category, and upsert into discovery_stocks."""
        try:
            from nselib import capital_market as cm

            eq_df = cm.equity_list()
            if eq_df is None or eq_df.empty:
                return 0

            n50_set = set()
            next50_set = set()
            mid150_set = set()
            small250_set = set()

            try:
                df = cm.nifty50_equity_list()
                if df is not None and not df.empty and "Symbol" in df:
                    n50_set = set(df["Symbol"].str.strip())
            except Exception as e:
                logging.warning(f"Failed to fetch Nifty 50 list: {e}")

            try:
                df = cm.niftynext50_equity_list()
                if df is not None and not df.empty and "Symbol" in df:
                    next50_set = set(df["Symbol"].str.strip())
            except Exception as e:
                logging.warning(f"Failed to fetch Nifty Next 50 list: {e}")

            try:
                df = cm.niftymidcap150_equity_list()
                if df is not None and not df.empty and "Symbol" in df:
                    mid150_set = set(df["Symbol"].str.strip())
            except Exception as e:
                logging.warning(f"Failed to fetch Nifty Midcap 150 list: {e}")

            try:
                df = cm.niftysmallcap250_equity_list()
                if df is not None and not df.empty and "Symbol" in df:
                    small250_set = set(df["Symbol"].str.strip())
            except Exception as e:
                logging.warning(f"Failed to fetch Nifty Smallcap 250 list: {e}")

            stocks = []
            for _, row in eq_df.iterrows():
                symbol = str(row.get("SYMBOL", "")).strip()
                name = str(row.get("NAME OF COMPANY", "")).strip()
                if not symbol or symbol == "nan":
                    continue

                if symbol in n50_set or symbol in next50_set:
                    market_cap = "Large Cap"
                elif symbol in mid150_set:
                    market_cap = "Mid Cap"
                elif symbol in small250_set:
                    market_cap = "Small Cap"
                else:
                    market_cap = "Micro Cap"

                stocks.append(
                    {
                        "symbol": symbol,
                        "name": name,
                        "isin": None,
                        "market_cap_category": market_cap,
                    }
                )

            if not stocks:
                return 0

            batch_size = 500
            count = 0
            for i in range(0, len(stocks), batch_size):
                batch = stocks[i : i + batch_size]
                stmt = sqlite_insert(DiscoveryStock).values(batch)
                stmt = stmt.on_conflict_do_update(
                    index_elements=["symbol"],
                    set_={
                        "name": stmt.excluded.name,
                        "market_cap_category": stmt.excluded.market_cap_category,
                    },
                )
                await self.session.execute(stmt)
                count += len(batch)

            await self.session.commit()
            logging.info(f"Synced {count} Stocks into discovery_stocks")
            return count
        except Exception as e:
            await self.session.rollback()
            logging.error(f"Error syncing Stocks: {e}")
            raise

    async def sync_indices(self) -> int:
        """Fetch indices from nselib and upsert into discovery_indices."""
        try:
            from nselib import capital_market as cm

            idx_df = cm.market_watch_all_indices()
            if idx_df is None or idx_df.empty:
                return 0

            indices = []
            seen = set()
            for _, row in idx_df.iterrows():
                symbol = str(row.get("indexSymbol") or row.get("index") or "").strip()
                if not symbol or symbol in seen or symbol == "nan":
                    continue
                seen.add(symbol)
                indices.append(
                    {
                        "symbol": symbol,
                        "name": symbol,
                    }
                )

            if not indices:
                return 0

            batch_size = 500
            count = 0
            for i in range(0, len(indices), batch_size):
                batch = indices[i : i + batch_size]
                stmt = sqlite_insert(DiscoveryIndex).values(batch)
                stmt = stmt.on_conflict_do_update(
                    index_elements=["symbol"], set_={"name": stmt.excluded.name}
                )
                await self.session.execute(stmt)
                count += len(batch)

            await self.session.commit()
            logging.info(f"Synced {count} Indices into discovery_indices")
            return count
        except Exception as e:
            await self.session.rollback()
            logging.error(f"Error syncing Indices: {e}")
            raise

    async def sync_etfs(self) -> int:
        """Fetch ETFs from nselib bhav copy / equity data, extract fund house, and upsert into discovery_etfs."""
        try:
            from nselib import capital_market as cm

            latest_bhav = None
            for days_back in range(1, 10):
                d_str = (date.today() - timedelta(days=days_back)).strftime("%d-%m-%Y")
                try:
                    bhav = cm.bhav_copy_equities(d_str)
                    if bhav is not None and not bhav.empty:
                        latest_bhav = bhav
                        break
                except Exception:
                    continue

            etfs = []
            if latest_bhav is not None and not latest_bhav.empty:
                sym_col = "TckrSymb" if "TckrSymb" in latest_bhav else "SYMBOL"
                name_col = (
                    "FinInstrmNm" if "FinInstrmNm" in latest_bhav else "NAME OF COMPANY"
                )

                mask = latest_bhav[sym_col].astype(str).str.contains(
                    "ETF|BEES", case=False, na=False
                ) | latest_bhav[name_col].astype(str).str.contains(
                    "ETF|BEES", case=False, na=False
                )
                etf_rows = latest_bhav[mask]

                seen = set()
                for _, row in etf_rows.iterrows():
                    symbol = str(row.get(sym_col, "")).strip()
                    name = str(row.get(name_col, "")).strip()
                    if not symbol or symbol in seen or symbol == "nan":
                        continue
                    seen.add(symbol)

                    fund_house = extract_etf_fund_house(name, symbol)

                    underlying = None
                    upper_name = name.upper()
                    upper_sym = symbol.upper()
                    if (
                        "NIFTY 50" in upper_name
                        or "NIFTYBEES" in upper_sym
                        or "NIFT50" in upper_name
                        or "N50" in upper_name
                    ):
                        underlying = "NIFTY 50"
                    elif "BANK" in upper_name or "BANKBEES" in upper_sym:
                        underlying = "NIFTY BANK"
                    elif "GOLD" in upper_name or "GOLDBEES" in upper_sym:
                        underlying = "GOLD"
                    elif "SILVER" in upper_name or "SILVERBEES" in upper_sym:
                        underlying = "SILVER"
                    elif (
                        "IT" in upper_name
                        or "ITBEES" in upper_sym
                        or "TECH" in upper_name
                    ):
                        underlying = "NIFTY IT"
                    elif "AUTO" in upper_name or "AUTOBEES" in upper_sym:
                        underlying = "NIFTY AUTO"
                    elif "PHARMA" in upper_name or "HEALTH" in upper_name:
                        underlying = "NIFTY PHARMA"
                    elif "PSU" in upper_name:
                        underlying = "NIFTY PSU BANK"

                    etfs.append(
                        {
                            "symbol": symbol,
                            "name": name,
                            "fund_house": fund_house,
                            "underlying_index": underlying,
                        }
                    )

            if not etfs:
                eq_df = cm.equity_list()
                if eq_df is not None and not eq_df.empty:
                    mask = eq_df["NAME OF COMPANY"].astype(str).str.contains(
                        "ETF|BEES", case=False, na=False
                    ) | eq_df["SYMBOL"].astype(str).str.contains(
                        "ETF|BEES", case=False, na=False
                    )
                    for _, row in eq_df[mask].iterrows():
                        symbol = str(row.get("SYMBOL", "")).strip()
                        name = str(row.get("NAME OF COMPANY", "")).strip()
                        if symbol:
                            fh = extract_etf_fund_house(name, symbol)
                            etfs.append(
                                {
                                    "symbol": symbol,
                                    "name": name,
                                    "fund_house": fh,
                                    "underlying_index": None,
                                }
                            )

            if not etfs:
                return 0

            batch_size = 500
            count = 0
            for i in range(0, len(etfs), batch_size):
                batch = etfs[i : i + batch_size]
                stmt = sqlite_insert(DiscoveryETF).values(batch)
                stmt = stmt.on_conflict_do_update(
                    index_elements=["symbol"],
                    set_={
                        "name": stmt.excluded.name,
                        "fund_house": stmt.excluded.fund_house,
                        "underlying_index": stmt.excluded.underlying_index,
                    },
                )
                await self.session.execute(stmt)
                count += len(batch)

            await self.session.commit()
            logging.info(f"Synced {count} ETFs into discovery_etfs")
            return count
        except Exception as e:
            await self.session.rollback()
            logging.error(f"Error syncing ETFs: {e}")
            raise

    async def sync_all_discovery_data(self) -> Dict[str, int]:
        """Perform full refresh of MFs, Stocks, Indices, and ETFs discovery data."""
        mfs = await self.sync_mfs()
        stocks = await self.sync_stocks()
        indices = await self.sync_indices()
        etfs = await self.sync_etfs()
        return {"mfs": mfs, "stocks": stocks, "indices": indices, "etfs": etfs}

    # ==================== QUERY METHODS ====================

    async def _enrich_returns(
        self, items: List[Dict[str, Any]], asset_type: str, identifier_key: str
    ) -> List[Dict[str, Any]]:
        """Cross-references page items against main assets & prices tables to compute 1Y, 3Y, 5Y trailing returns."""
        if not items:
            return items

        identifiers = [item[identifier_key] for item in items if identifier_key in item]
        if not identifiers:
            return items

        result = await self.session.execute(
            select(Asset.id, Asset.identifier).where(
                Asset.identifier.in_(identifiers),
                Asset.asset_type.in_([asset_type, "STOCK", "ETF"])
                if asset_type in ["STOCK", "ETF"]
                else (Asset.asset_type == asset_type),
            )
        )
        asset_map = {row.identifier: row.id for row in result.all()}
        valid_asset_ids = list(asset_map.values())

        if not valid_asset_ids:
            return items

        cutoff_date = date.today() - timedelta(days=6 * 365)
        price_result = await self.session.execute(
            select(Price.asset_id, Price.date, Price.close_price)
            .where(Price.asset_id.in_(valid_asset_ids))
            .where(Price.date >= cutoff_date)
            .order_by(Price.date)
        )
        rows = price_result.all()

        if not rows:
            return items

        df = pd.DataFrame(rows, columns=["asset_id", "date", "price"])

        for item in items:
            aid = asset_map.get(item[identifier_key])
            if not aid:
                continue

            asset_df = df[df["asset_id"] == aid]
            if asset_df.empty:
                continue

            asset_df = asset_df.set_index("date")
            latest_date = asset_df.index.max()
            latest_val = asset_df.loc[latest_date, "price"]

            if isinstance(latest_val, pd.Series):
                latest_val = latest_val.iloc[-1]

            def get_past_val(years):
                target_date = latest_date - pd.DateOffset(years=years)
                future_slice = asset_df[asset_df.index >= target_date.date()]
                if future_slice.empty:
                    return None
                actual_date = future_slice.index[0]
                if (actual_date - target_date.date()).days > 10:
                    return None
                val = future_slice.iloc[0]["price"]
                return val.iloc[-1] if isinstance(val, pd.Series) else val

            val_1y = get_past_val(1)
            if val_1y and float(val_1y) > 0:
                item["returns1Y"] = (
                    (float(latest_val) / float(val_1y)) ** (1 / 1) - 1
                ) * 100
            val_3y = get_past_val(3)
            if val_3y and float(val_3y) > 0:
                item["returns3Y"] = (
                    (float(latest_val) / float(val_3y)) ** (1 / 3) - 1
                ) * 100
            val_5y = get_past_val(5)
            if val_5y and float(val_5y) > 0:
                item["returns5Y"] = (
                    (float(latest_val) / float(val_5y)) ** (1 / 5) - 1
                ) * 100

        return items

    async def get_mf_screener(
        self,
        search: Optional[str] = None,
        fund_house: Optional[str] = None,
        scheme_category: Optional[str] = None,
        page: int = 1,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        query = select(DiscoveryMF)

        if search:
            search_words = search.strip().split()
            conditions = []
            for w in search_words:
                pattern = f"%{w}%"
                conditions.append(
                    or_(
                        DiscoveryMF.name.ilike(pattern),
                        DiscoveryMF.identifier.ilike(pattern),
                    )
                )
            query = query.where(and_(*conditions))

        if fund_house:
            query = query.where(DiscoveryMF.fund_house.ilike(f"%{fund_house.strip()}%"))

        if scheme_category:
            query = query.where(
                DiscoveryMF.category.ilike(f"%{scheme_category.strip()}%")
            )

        query = query.order_by(DiscoveryMF.name).offset((page - 1) * limit).limit(limit)

        result = await self.session.execute(query)
        db_mfs = result.scalars().all()

        if (
            not db_mfs
            and page == 1
            and not search
            and not fund_house
            and not scheme_category
        ):
            await self.sync_mfs()
            result = await self.session.execute(query)
            db_mfs = result.scalars().all()

        items = [
            {
                "id": mf.id,
                "identifier": mf.identifier,
                "name": mf.name,
                "fundHouse": mf.fund_house,
                "category": mf.category,
                "schemeType": mf.scheme_type,
                "returns1Y": mf.returns_1y,
                "returns3Y": mf.returns_3y,
                "returns5Y": mf.returns_5y,
            }
            for mf in db_mfs
        ]

        return await self._enrich_returns(items, "MUTUAL_FUND", "identifier")

    async def get_stock_screener(
        self,
        search: Optional[str] = None,
        market_cap_category: Optional[str] = None,
        page: int = 1,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        query = select(DiscoveryStock)

        if search:
            search_words = search.strip().split()
            conditions = []
            for w in search_words:
                pattern = f"%{w}%"
                conditions.append(
                    or_(
                        DiscoveryStock.name.ilike(pattern),
                        DiscoveryStock.symbol.ilike(pattern),
                        DiscoveryStock.isin.ilike(pattern),
                    )
                )
            query = query.where(and_(*conditions))

        if market_cap_category:
            query = query.where(
                DiscoveryStock.market_cap_category.ilike(
                    f"%{market_cap_category.strip()}%"
                )
            )

        query = (
            query.order_by(DiscoveryStock.symbol)
            .offset((page - 1) * limit)
            .limit(limit)
        )

        result = await self.session.execute(query)
        db_stocks = result.scalars().all()

        if not db_stocks and page == 1 and not search and not market_cap_category:
            await self.sync_stocks()
            result = await self.session.execute(query)
            db_stocks = result.scalars().all()

        items = [
            {
                "id": stock.id,
                "symbol": stock.symbol,
                "name": stock.name,
                "isin": stock.isin,
                "marketCapCategory": stock.market_cap_category,
                "returns1Y": stock.returns_1y,
                "returns3Y": stock.returns_3y,
                "returns5Y": stock.returns_5y,
            }
            for stock in db_stocks
        ]

        return await self._enrich_returns(items, "STOCK", "symbol")

    async def get_index_screener(
        self, search: Optional[str] = None, page: int = 1, limit: int = 50
    ) -> List[Dict[str, Any]]:
        query = select(DiscoveryIndex)

        if search:
            search_words = search.strip().split()
            conditions = []
            for w in search_words:
                pattern = f"%{w}%"
                conditions.append(
                    or_(
                        DiscoveryIndex.name.ilike(pattern),
                        DiscoveryIndex.symbol.ilike(pattern),
                    )
                )
            query = query.where(and_(*conditions))

        query = (
            query.order_by(DiscoveryIndex.symbol)
            .offset((page - 1) * limit)
            .limit(limit)
        )

        result = await self.session.execute(query)
        db_indices = result.scalars().all()

        if not db_indices and page == 1 and not search:
            await self.sync_indices()
            result = await self.session.execute(query)
            db_indices = result.scalars().all()

        items = [
            {
                "id": idx.id,
                "symbol": idx.symbol,
                "name": idx.name,
                "returns1Y": idx.returns_1y,
                "returns3Y": idx.returns_3y,
                "returns5Y": idx.returns_5y,
            }
            for idx in db_indices
        ]

        return await self._enrich_returns(items, "INDEX", "symbol")

    async def get_etf_screener(
        self,
        search: Optional[str] = None,
        fund_house: Optional[str] = None,
        underlying_index: Optional[str] = None,
        page: int = 1,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        query = select(DiscoveryETF)

        if search:
            search_words = search.strip().split()
            conditions = []
            for w in search_words:
                pattern = f"%{w}%"
                conditions.append(
                    or_(
                        DiscoveryETF.name.ilike(pattern),
                        DiscoveryETF.symbol.ilike(pattern),
                        DiscoveryETF.fund_house.ilike(pattern),
                    )
                )
            query = query.where(and_(*conditions))

        if fund_house:
            query = query.where(
                DiscoveryETF.fund_house.ilike(f"%{fund_house.strip()}%")
            )

        if underlying_index:
            query = query.where(
                DiscoveryETF.underlying_index.ilike(f"%{underlying_index.strip()}%")
            )

        query = (
            query.order_by(DiscoveryETF.symbol).offset((page - 1) * limit).limit(limit)
        )

        result = await self.session.execute(query)
        db_etfs = result.scalars().all()

        if (
            not db_etfs
            and page == 1
            and not search
            and not fund_house
            and not underlying_index
        ):
            await self.sync_etfs()
            result = await self.session.execute(query)
            db_etfs = result.scalars().all()

        items = [
            {
                "id": etf.id,
                "symbol": etf.symbol,
                "name": etf.name,
                "fundHouse": etf.fund_house,
                "underlyingIndex": etf.underlying_index,
                "returns1Y": etf.returns_1y,
                "returns3Y": etf.returns_3y,
                "returns5Y": etf.returns_5y,
            }
            for etf in db_etfs
        ]

        return await self._enrich_returns(items, "ETF", "symbol")
