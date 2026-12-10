from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime
from .asset import AssetResponse


class WatchlistAssetBase(BaseModel):
    asset_id: int
    is_benchmark: bool = False
    sort_order: int = 0


class WatchlistAssetCreate(WatchlistAssetBase):
    pass


class WatchlistAssetResponse(WatchlistAssetBase):
    id: int
    watchlist_id: int
    asset: AssetResponse

    model_config = ConfigDict(from_attributes=True)


class WatchlistBase(BaseModel):
    name: str
    description: Optional[str] = None


class WatchlistCreate(WatchlistBase):
    pass


class WatchlistUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class WatchlistResponse(WatchlistBase):
    id: int
    user_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    items: List[WatchlistAssetResponse] = []

    model_config = ConfigDict(from_attributes=True)
