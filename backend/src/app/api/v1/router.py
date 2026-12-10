from fastapi import APIRouter

# Import sub-routers here when they are created
from app.api.v1 import assets, watchlists
from app.api.v1 import settings
from app.api.v1 import analysis
from app.api.v1 import screener, market

api_router = APIRouter()

api_router.include_router(assets.router, prefix="/assets", tags=["assets"])
api_router.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
api_router.include_router(watchlists.router, prefix="/watchlists", tags=["watchlists"])
# api_router.include_router(data.router, prefix="/data", tags=["data"])
api_router.include_router(screener.router, prefix="/screener", tags=["screener"])
api_router.include_router(market.router, prefix="/market", tags=["market"])
api_router.include_router(settings.router, prefix="/settings", tags=["settings"])
