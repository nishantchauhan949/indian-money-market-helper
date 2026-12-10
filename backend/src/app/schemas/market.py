from pydantic import BaseModel
from typing import List, Dict, Any


class MarketOverviewResponse(BaseModel):
    indices: List[Dict[str, Any]]
    breadth: Dict[str, int]
    topGainers: List[Dict[str, Any]]
    topLosers: List[Dict[str, Any]]
