from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List

from app.database import get_db
from app.schemas.watchlist import (
    WatchlistResponse,
    WatchlistCreate,
    WatchlistUpdate,
    WatchlistAssetCreate,
)
from app.services.watchlist_service import WatchlistService

router = APIRouter()


@router.get("", response_model=List[WatchlistResponse])
async def list_watchlists(db: AsyncSession = Depends(get_db)):
    return await WatchlistService.get_watchlists(db)


@router.post("", response_model=WatchlistResponse, status_code=status.HTTP_201_CREATED)
async def create_watchlist(
    watchlist_in: WatchlistCreate, db: AsyncSession = Depends(get_db)
):
    return await WatchlistService.create_watchlist(db, watchlist_in)


@router.get("/{id}", response_model=WatchlistResponse)
async def get_watchlist(id: int, db: AsyncSession = Depends(get_db)):
    return await WatchlistService.get_watchlist(db, id)


@router.put("/{id}", response_model=WatchlistResponse)
async def update_watchlist(
    id: int, watchlist_in: WatchlistUpdate, db: AsyncSession = Depends(get_db)
):
    return await WatchlistService.update_watchlist(db, id, watchlist_in)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_watchlist(id: int, db: AsyncSession = Depends(get_db)):
    await WatchlistService.delete_watchlist(db, id)


@router.post("/{id}/assets", response_model=WatchlistResponse)
async def add_asset_to_watchlist(
    id: int, asset_in: WatchlistAssetCreate, db: AsyncSession = Depends(get_db)
):
    return await WatchlistService.add_asset_to_watchlist(db, id, asset_in)


@router.delete("/{id}/assets/{asset_id}", response_model=WatchlistResponse)
async def remove_asset_from_watchlist(
    id: int, asset_id: int, db: AsyncSession = Depends(get_db)
):
    return await WatchlistService.remove_asset_from_watchlist(db, id, asset_id)
