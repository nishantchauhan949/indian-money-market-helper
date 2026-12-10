from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import date, datetime


class AssetBase(BaseModel):
    identifier: str
    asset_type: str
    display_name: str
    fund_house: Optional[str] = None
    scheme_category: Optional[str] = None
    scheme_type: Optional[str] = None
    isin_growth: Optional[str] = None


class AssetCreate(AssetBase):
    pass


class AssetResponse(AssetBase):
    id: int
    data_start_date: Optional[date] = None
    data_end_date: Optional[date] = None
    last_fetched_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
