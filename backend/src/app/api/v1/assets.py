import httpx
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_
from typing import List, Optional
from datetime import date

from app.database import get_db
from app.models.asset import Asset
from app.schemas.asset import AssetResponse, AssetCreate
from app.config import settings

router = APIRouter()


@router.post("", response_model=AssetResponse, status_code=status.HTTP_201_CREATED)
async def create_asset(asset_in: AssetCreate, db: AsyncSession = Depends(get_db)):
    stmt = select(Asset).where(
        Asset.identifier == asset_in.identifier, Asset.asset_type == asset_in.asset_type
    )
    result = await db.execute(stmt)
    existing = result.scalar_one_or_none()
    if existing:
        return existing

    new_asset = Asset(
        identifier=asset_in.identifier,
        asset_type=asset_in.asset_type,
        display_name=asset_in.display_name,
        fund_house=asset_in.fund_house,
        scheme_category=asset_in.scheme_category,
        scheme_type=asset_in.scheme_type,
    )
    db.add(new_asset)
    await db.commit()
    await db.refresh(new_asset)

    # We block the request to fetch data from earliest inception date so frontend renders complete charts
    from app.services.data_service import DataService
    import logging

    try:
        svc = DataService(db)
        await svc.ensure_asset_data(
            new_asset.id, settings.earliest_fetch_date, date.today()
        )

        # Refresh to get updated data_start_date and data_end_date
        await db.refresh(new_asset)
    except Exception as e:
        logging.error(f"Synchronous fetch failed for asset {new_asset.id}: {e}")

    return new_asset


@router.get("", response_model=List[AssetResponse])
async def list_assets(
    q: Optional[str] = None,
    asset_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Asset)
    if asset_type:
        stmt = stmt.where(Asset.asset_type == asset_type)
    if q:
        search_pattern = f"%{q}%"
        stmt = stmt.where(
            or_(
                Asset.display_name.ilike(search_pattern),
                Asset.identifier.ilike(search_pattern),
            )
        )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/search/mf")
async def search_mf(q: str = Query(..., min_length=3)):
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(
                f"{settings.mfapi_base_url}/search", params={"q": q}, timeout=10.0
            )
            response.raise_for_status()
            return response.json()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e)
            )
