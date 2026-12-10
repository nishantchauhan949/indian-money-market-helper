from fastapi import APIRouter, Depends, Query
from typing import Optional
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.services.data_service import DataService
from app.services.analysis_service import AnalysisService
from app.config import settings

router = APIRouter()


async def get_analysis_service(db: AsyncSession = Depends(get_db)) -> AnalysisService:
    data_service = DataService(db)
    return AnalysisService(data_service)


@router.get("/compare")
async def compare(
    asset_ids: str = Query(...),
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    service: AnalysisService = Depends(get_analysis_service),
):
    if not start_date:
        start_date = settings.earliest_fetch_date
    if not end_date:
        end_date = date.today()
    parsed_ids = [int(i.strip()) for i in asset_ids.split(",") if i.strip()]
    return await service.get_compare_data(parsed_ids, start_date, end_date)


@router.get("/rolling")
async def rolling(
    asset_ids: str = Query(...),
    benchmark_id: int = Query(...),
    window: str = Query("1Y"),
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    service: AnalysisService = Depends(get_analysis_service),
):
    if not start_date:
        start_date = settings.earliest_fetch_date
    if not end_date:
        end_date = date.today()
    parsed_ids = [int(i.strip()) for i in asset_ids.split(",") if i.strip()]
    return await service.get_rolling_data(
        parsed_ids, benchmark_id, window, start_date, end_date
    )


@router.get("/metrics")
async def metrics(
    asset_ids: str = Query(...),
    service: AnalysisService = Depends(get_analysis_service),
):
    parsed_ids = [int(i.strip()) for i in asset_ids.split(",") if i.strip()]
    return await service.get_metrics_for_projections(parsed_ids)
