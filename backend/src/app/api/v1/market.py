from fastapi import APIRouter, Depends
from typing import Any

from app.schemas.market import MarketOverviewResponse
from app.services.market_service import MarketService

router = APIRouter()


def get_market_service():
    return MarketService()


@router.get("/overview", response_model=MarketOverviewResponse)
def get_market_overview(
    market_service: MarketService = Depends(get_market_service),
) -> Any:
    """
    Get live market snapshot including indices, gainers, and losers.
    """
    overview = market_service.get_market_overview()
    return overview
