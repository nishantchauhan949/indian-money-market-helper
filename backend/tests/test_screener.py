import pytest
from datetime import date, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from httpx import AsyncClient

from app.models.discovery import (
    DiscoveryMF,
    DiscoveryStock,
    DiscoveryIndex,
    DiscoveryETF,
)
from app.models.asset import Asset
from app.models.price import Price
from app.services.screener_service import ScreenerService


@pytest.mark.asyncio
async def test_screener_service_mf_query(db_session: AsyncSession):
    # Seed mock discovery MFs
    mf1 = DiscoveryMF(
        identifier="100001",
        name="HDFC Top 100 Fund - Growth",
        fund_house="HDFC Asset Management Company Limited",
        category="Equity Scheme - Large Cap Fund",
        scheme_type="Open Ended",
    )
    mf2 = DiscoveryMF(
        identifier="100002",
        name="SBI Small Cap Fund - Growth",
        fund_house="SBI Funds Management Limited",
        category="Equity Scheme - Small Cap Fund",
        scheme_type="Open Ended",
    )
    db_session.add_all([mf1, mf2])
    await db_session.commit()

    service = ScreenerService(db_session)

    # Test get all
    results = await service.get_mf_screener(limit=10)
    assert len(results) == 2

    # Test search filter
    search_res = await service.get_mf_screener(search="HDFC")
    assert len(search_res) == 1
    assert search_res[0]["identifier"] == "100001"

    # Test fund house filter
    fh_res = await service.get_mf_screener(fund_house="SBI")
    assert len(fh_res) == 1
    assert fh_res[0]["identifier"] == "100002"

    # Test category filter
    cat_res = await service.get_mf_screener(scheme_category="Small Cap")
    assert len(cat_res) == 1
    assert cat_res[0]["identifier"] == "100002"


@pytest.mark.asyncio
async def test_screener_service_stock_query(db_session: AsyncSession):
    s1 = DiscoveryStock(
        symbol="RELIANCE",
        name="Reliance Industries Limited",
        isin="INE002A01018",
        market_cap_category="Large Cap",
    )
    s2 = DiscoveryStock(
        symbol="TATAELXSI",
        name="Tata Elxsi Limited",
        isin="INE670A01012",
        market_cap_category="Mid Cap",
    )
    db_session.add_all([s1, s2])
    await db_session.commit()

    service = ScreenerService(db_session)

    results = await service.get_stock_screener(limit=10)
    assert len(results) == 2

    lc_res = await service.get_stock_screener(market_cap_category="Large Cap")
    assert len(lc_res) == 1
    assert lc_res[0]["symbol"] == "RELIANCE"

    search_res = await service.get_stock_screener(search="Tata")
    assert len(search_res) == 1
    assert search_res[0]["symbol"] == "TATAELXSI"


@pytest.mark.asyncio
async def test_screener_service_index_query(db_session: AsyncSession):
    idx1 = DiscoveryIndex(symbol="NIFTY 50", name="NIFTY 50 Benchmark Index")
    idx2 = DiscoveryIndex(symbol="NIFTY BANK", name="NIFTY Bank Sector Index")
    db_session.add_all([idx1, idx2])
    await db_session.commit()

    service = ScreenerService(db_session)

    results = await service.get_index_screener(limit=10)
    assert len(results) == 2

    search_res = await service.get_index_screener(search="BANK")
    assert len(search_res) == 1
    assert search_res[0]["symbol"] == "NIFTY BANK"


@pytest.mark.asyncio
async def test_screener_service_etf_query(db_session: AsyncSession):
    etf1 = DiscoveryETF(
        symbol="NIFTYBEES",
        name="Nippon India ETF Nifty 50 BeES",
        underlying_index="NIFTY 50",
    )
    etf2 = DiscoveryETF(
        symbol="GOLDBEES", name="Nippon India ETF Gold BeES", underlying_index="GOLD"
    )
    db_session.add_all([etf1, etf2])
    await db_session.commit()

    service = ScreenerService(db_session)

    results = await service.get_etf_screener(limit=10)
    assert len(results) == 2

    gold_res = await service.get_etf_screener(underlying_index="GOLD")
    assert len(gold_res) == 1
    assert gold_res[0]["symbol"] == "GOLDBEES"


@pytest.mark.asyncio
async def test_screener_returns_enrichment(db_session: AsyncSession):
    # Track an asset in Asset and Price table
    asset = Asset(
        identifier="NIFTYBEES",
        asset_type="STOCK",
        display_name="Nippon India ETF Nifty 50 BeES",
    )
    db_session.add(asset)
    await db_session.commit()

    # Add historical prices (today and 1 year ago)
    today = date.today()
    one_yr_ago = today - timedelta(days=365)

    p1 = Price(
        asset_id=asset.id, date=one_yr_ago, close_price=100.0, raw_close_price=100.0
    )
    p2 = Price(asset_id=asset.id, date=today, close_price=120.0, raw_close_price=120.0)
    db_session.add_all([p1, p2])

    stock = DiscoveryStock(
        symbol="NIFTYBEES",
        name="Nippon India ETF Nifty 50 BeES",
        market_cap_category="Large Cap",
    )
    db_session.add(stock)
    await db_session.commit()

    service = ScreenerService(db_session)
    res = await service.get_stock_screener(search="NIFTYBEES")
    assert len(res) == 1
    # 100 to 120 is 20% return
    assert res[0]["returns1Y"] is not None
    assert round(res[0]["returns1Y"], 1) == 20.0


@pytest.mark.asyncio
async def test_screener_api_endpoints(client: AsyncClient, db_session: AsyncSession):
    mf = DiscoveryMF(
        identifier="100005",
        name="Axis Bluechip Fund - Direct Plan",
        fund_house="Axis Mutual Fund",
        category="Equity Scheme - Large Cap Fund",
        scheme_type="Open Ended",
    )
    stock = DiscoveryStock(
        symbol="INFY",
        name="Infosys Limited",
        isin="INE009A01021",
        market_cap_category="Large Cap",
    )
    idx = DiscoveryIndex(symbol="NIFTY IT", name="Nifty IT Index")
    etf = DiscoveryETF(
        symbol="NETFIT", name="Nippon India ETF Nifty IT", underlying_index="NIFTY IT"
    )

    db_session.add_all([mf, stock, idx, etf])
    await db_session.commit()

    # Test GET /api/v1/screener/mf
    resp = await client.get("/api/v1/screener/mf?search=Axis")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["identifier"] == "100005"

    # Test GET /api/v1/screener/stocks
    resp = await client.get("/api/v1/screener/stocks?marketCapCategory=Large Cap")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["symbol"] == "INFY"

    # Test GET /api/v1/screener/indices
    resp = await client.get("/api/v1/screener/indices?search=NIFTY")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["symbol"] == "NIFTY IT"

    # Test GET /api/v1/screener/etfs
    resp = await client.get("/api/v1/screener/etfs?underlyingIndex=NIFTY IT")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["symbol"] == "NETFIT"

    # Test POST /api/v1/screener/sync
    resp = await client.post("/api/v1/screener/sync")
    assert resp.status_code == 200
    assert "sync" in resp.json()["message"].lower()
