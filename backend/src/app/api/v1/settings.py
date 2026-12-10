from fastapi import APIRouter, BackgroundTasks, HTTPException, status
from pydantic import BaseModel
from typing import List
from app.database import AsyncSessionLocal
from app.services.data_service import DataService
from app.cache import AppCache

router = APIRouter()


class RefetchAssetsRequest(BaseModel):
    asset_ids: List[int]


# Global state
sync_state = {
    "status": "IDLE",  # IDLE, RUNNING, ERROR, DONE
    "message": "",
    "fetched_assets": 0,
    "total_assets": 0,
    "eta_seconds": 0,
}


def update_progress(fetched: int, total: int, eta: int):
    global sync_state
    sync_state["fetched_assets"] = fetched
    sync_state["total_assets"] = total
    sync_state["eta_seconds"] = eta


async def run_sync_task(clear_data: bool):
    global sync_state
    sync_state["status"] = "RUNNING"
    sync_state["message"] = "Initializing sync..."
    sync_state["fetched_assets"] = 0
    sync_state["total_assets"] = 0
    sync_state["eta_seconds"] = 0

    try:
        async with AsyncSessionLocal() as session:
            data_service = DataService(session)
            if clear_data:
                sync_state["message"] = "Clearing existing data..."
                await data_service.clear_all_data()

            sync_state["message"] = "Fetching asset data..."
            await data_service.refresh_all_tracked(progress_callback=update_progress)

        await AppCache.clear_all()

        sync_state["status"] = "DONE"
        sync_state["message"] = "Sync completed successfully"
        sync_state["eta_seconds"] = 0
    except Exception as e:
        sync_state["status"] = "ERROR"
        sync_state["message"] = str(e)
        sync_state["eta_seconds"] = 0


async def run_refetch_specific_task(asset_ids: List[int]):
    global sync_state
    sync_state["status"] = "RUNNING"
    sync_state["message"] = f"Refetching data for {len(asset_ids)} selected assets..."
    sync_state["fetched_assets"] = 0
    sync_state["total_assets"] = len(asset_ids)
    sync_state["eta_seconds"] = 0

    try:
        async with AsyncSessionLocal() as session:
            data_service = DataService(session)
            await data_service.refetch_specific_assets(
                asset_ids, progress_callback=update_progress
            )

        sync_state["status"] = "DONE"
        sync_state["message"] = (
            f"Refetched data for {len(asset_ids)} assets successfully"
        )
        sync_state["eta_seconds"] = 0
    except Exception as e:
        sync_state["status"] = "ERROR"
        sync_state["message"] = str(e)
        sync_state["eta_seconds"] = 0


@router.post("/fetch")
async def fetch_data(background_tasks: BackgroundTasks):
    if sync_state["status"] == "RUNNING":
        return {"message": "Sync already in progress"}

    background_tasks.add_task(run_sync_task, clear_data=False)
    return {"message": "Fetch started"}


@router.post("/clear-and-fetch")
async def clear_and_fetch_data(background_tasks: BackgroundTasks):
    if sync_state["status"] == "RUNNING":
        return {"message": "Sync already in progress"}

    background_tasks.add_task(run_sync_task, clear_data=True)
    return {"message": "Clear and fetch started"}


@router.post("/refetch-assets")
async def refetch_specific_assets(
    body: RefetchAssetsRequest, background_tasks: BackgroundTasks
):
    if sync_state["status"] == "RUNNING":
        return {"message": "Sync already in progress"}

    if not body.asset_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="No asset_ids provided"
        )

    background_tasks.add_task(run_refetch_specific_task, asset_ids=body.asset_ids)
    return {"message": f"Refetch task started for {len(body.asset_ids)} assets"}


@router.post("/cache/clear")
async def clear_cache():
    await AppCache.clear_all()
    return {"message": "Cache invalidated successfully"}


@router.get("/sync-status")
async def get_sync_status():
    return sync_state
