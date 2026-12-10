from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class ScreenerMFRequest(BaseModel):
    fund_house: Optional[str] = None
    scheme_category: Optional[str] = None


class ScreenerMFResponse(BaseModel):
    data: List[Dict[str, Any]]
