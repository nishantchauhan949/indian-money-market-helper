from fastapi import APIRouter, Depends, Query, BackgroundTasks
from typing import Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db, AsyncSessionLocal
from app.services.screener_service import ScreenerService

router = APIRouter()

discovery_sync_state = {"status": "IDLE", "target": None, "message": "", "count": 0}


async def run_discovery_sync_task(target: str = "all"):
    global discovery_sync_state
    discovery_sync_state["status"] = "RUNNING"
    discovery_sync_state["target"] = target
    discovery_sync_state["message"] = f"Initializing {target} discovery sync..."
    discovery_sync_state["count"] = 0

    try:
        async with AsyncSessionLocal() as session:
            service = ScreenerService(session)
            if target == "etfs":
                discovery_sync_state["message"] = "Fetching ETFs from nselib..."
                count = await service.sync_etfs()
                discovery_sync_state["count"] = count
                discovery_sync_state["message"] = f"Successfully synced {count} ETFs."
            elif target == "stocks":
                discovery_sync_state["message"] = (
                    "Fetching Stocks & market cap categories from nselib..."
                )
                count = await service.sync_stocks()
                discovery_sync_state["count"] = count
                discovery_sync_state["message"] = f"Successfully synced {count} Stocks."
            elif target == "mfs":
                discovery_sync_state["message"] = "Fetching Mutual Funds from AMFI..."
                count = await service.sync_mfs()
                discovery_sync_state["count"] = count
                discovery_sync_state["message"] = (
                    f"Successfully synced {count} Mutual Funds."
                )
            elif target == "indices":
                discovery_sync_state["message"] = "Fetching Indices from nselib..."
                count = await service.sync_indices()
                discovery_sync_state["count"] = count
                discovery_sync_state["message"] = (
                    f"Successfully synced {count} Indices."
                )
            else:
                discovery_sync_state["message"] = (
                    "Fetching discovery data for all screeners..."
                )
                res = await service.sync_all_discovery_data()
                total = sum(res.values())
                discovery_sync_state["count"] = total
                discovery_sync_state["message"] = (
                    f"Synced MFs: {res.get('mfs', 0)}, Stocks: {res.get('stocks', 0)}, Indices: {res.get('indices', 0)}, ETFs: {res.get('etfs', 0)}."
                )

        discovery_sync_state["status"] = "DONE"
    except Exception as e:
        discovery_sync_state["status"] = "ERROR"
        discovery_sync_state["message"] = str(e)


async def get_screener_service(db: AsyncSession = Depends(get_db)):
    return ScreenerService(db)


@router.get("/mf")
async def get_mf_screener(
    search: Optional[str] = Query(
        None, description="Search by scheme name or identifier"
    ),
    fundHouse: Optional[str] = Query(None, description="Filter by fund house"),
    category: Optional[str] = Query(None, description="Filter by scheme category"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=500, description="Items per page"),
    screener_service: ScreenerService = Depends(get_screener_service),
) -> Any:
    """Mutual fund screener with search, filters, and pagination."""
    return await screener_service.get_mf_screener(
        search=search,
        fund_house=fundHouse,
        scheme_category=category,
        page=page,
        limit=limit,
    )


@router.get("/stocks")
async def get_stock_screener(
    search: Optional[str] = Query(
        None, description="Search by symbol, company name, or ISIN"
    ),
    marketCapCategory: Optional[str] = Query(
        None,
        description="Filter by market cap category (Large Cap, Mid Cap, Small Cap, Micro Cap)",
    ),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=500, description="Items per page"),
    screener_service: ScreenerService = Depends(get_screener_service),
) -> Any:
    """Stock screener with search, market cap filter, and pagination."""
    return await screener_service.get_stock_screener(
        search=search, market_cap_category=marketCapCategory, page=page, limit=limit
    )


@router.get("/indices")
async def get_index_screener(
    search: Optional[str] = Query(None, description="Search by index symbol or name"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=500, description="Items per page"),
    screener_service: ScreenerService = Depends(get_screener_service),
) -> Any:
    """Index screener with search and pagination."""
    return await screener_service.get_index_screener(
        search=search, page=page, limit=limit
    )


@router.get("/etfs")
async def get_etf_screener(
    search: Optional[str] = Query(None, description="Search by ETF symbol or name"),
    fundHouse: Optional[str] = Query(None, description="Filter by fund house"),
    underlyingIndex: Optional[str] = Query(
        None, description="Filter by underlying index or asset"
    ),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=500, description="Items per page"),
    screener_service: ScreenerService = Depends(get_screener_service),
) -> Any:
    """ETF screener with search, fund house, underlying index filter, and pagination."""
    return await screener_service.get_etf_screener(
        search=search,
        fund_house=fundHouse,
        underlying_index=underlyingIndex,
        page=page,
        limit=limit,
    )


@router.post("/sync")
async def sync_screener_data(
    background_tasks: BackgroundTasks,
    type: Optional[str] = Query(
        "all", description="Screener type: etfs, stocks, mfs, indices, or all"
    ),
) -> Any:
    """Trigger background sync of discovery data for specific or all screeners."""
    global discovery_sync_state
    if discovery_sync_state["status"] == "RUNNING":
        return {"message": "Sync already in progress", "status": "RUNNING"}

    background_tasks.add_task(run_discovery_sync_task, target=type)
    return {"message": f"Discovery sync for '{type}' started in background."}


@router.get("/sync-status")
async def get_screener_sync_status() -> Any:
    """Get current status of discovery data sync."""
    return discovery_sync_state
