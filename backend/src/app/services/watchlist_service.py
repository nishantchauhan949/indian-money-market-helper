from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status
from app.models.watchlist import Watchlist, WatchlistAsset
from app.models.asset import Asset
from app.schemas.watchlist import WatchlistCreate, WatchlistUpdate, WatchlistAssetCreate


class WatchlistService:
    @staticmethod
    async def create_watchlist(
        db: AsyncSession, watchlist_in: WatchlistCreate
    ) -> Watchlist:
        db_watchlist = Watchlist(**watchlist_in.model_dump())
        db.add(db_watchlist)
        await db.commit()
        await db.refresh(db_watchlist)
        return await WatchlistService.get_watchlist(db, db_watchlist.id)

    @staticmethod
    async def get_watchlists(db: AsyncSession) -> list[Watchlist]:
        stmt = select(Watchlist).options(
            selectinload(Watchlist.items).selectinload(WatchlistAsset.asset)
        )
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def get_watchlist(db: AsyncSession, watchlist_id: int) -> Watchlist:
        stmt = (
            select(Watchlist)
            .options(selectinload(Watchlist.items).selectinload(WatchlistAsset.asset))
            .where(Watchlist.id == watchlist_id)
        )
        result = await db.execute(stmt)
        watchlist = result.scalar_one_or_none()
        if not watchlist:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Watchlist not found"
            )
        return watchlist

    @staticmethod
    async def update_watchlist(
        db: AsyncSession, watchlist_id: int, watchlist_in: WatchlistUpdate
    ) -> Watchlist:
        watchlist = await WatchlistService.get_watchlist(db, watchlist_id)
        update_data = watchlist_in.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(watchlist, field, value)
        await db.commit()
        await db.refresh(watchlist)
        return watchlist

    @staticmethod
    async def delete_watchlist(db: AsyncSession, watchlist_id: int) -> None:
        watchlist = await WatchlistService.get_watchlist(db, watchlist_id)
        await db.delete(watchlist)
        await db.commit()

    @staticmethod
    async def add_asset_to_watchlist(
        db: AsyncSession, watchlist_id: int, asset_in: WatchlistAssetCreate
    ) -> Watchlist:
        await WatchlistService.get_watchlist(db, watchlist_id)

        # Check if asset exists
        stmt = select(Asset).where(Asset.id == asset_in.asset_id)
        result = await db.execute(stmt)
        asset = result.scalar_one_or_none()
        if not asset:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found"
            )

        # Check if already in watchlist
        stmt = select(WatchlistAsset).where(
            WatchlistAsset.watchlist_id == watchlist_id,
            WatchlistAsset.asset_id == asset_in.asset_id,
        )
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()

        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Asset already in watchlist",
            )

        new_asset = WatchlistAsset(
            watchlist_id=watchlist_id,
            asset_id=asset_in.asset_id,
            is_benchmark=asset_in.is_benchmark,
            sort_order=asset_in.sort_order,
        )
        db.add(new_asset)
        await db.commit()
        return await WatchlistService.get_watchlist(db, watchlist_id)

    @staticmethod
    async def remove_asset_from_watchlist(
        db: AsyncSession, watchlist_id: int, asset_id: int
    ) -> Watchlist:
        await WatchlistService.get_watchlist(db, watchlist_id)

        stmt = select(WatchlistAsset).where(
            WatchlistAsset.watchlist_id == watchlist_id,
            WatchlistAsset.asset_id == asset_id,
        )
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()

        if not existing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Asset not found in watchlist",
            )

        await db.delete(existing)
        await db.commit()
        return await WatchlistService.get_watchlist(db, watchlist_id)
