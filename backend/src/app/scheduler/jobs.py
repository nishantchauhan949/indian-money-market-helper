from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
import logging
from app.config import settings
from app.database import AsyncSessionLocal
from app.services.data_service import DataService
from app.services.screener_service import ScreenerService
from app.cache import AppCache

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def refresh_all_tracked_assets():
    logger.info("Starting daily market data refresh...")
    async with AsyncSessionLocal() as session:
        data_service = DataService(session)
        await data_service.refresh_all_tracked()
    await AppCache.clear_all()
    logger.info("Daily market data refresh completed.")


async def refresh_discovery_data():
    logger.info("Starting weekly discovery data refresh...")
    async with AsyncSessionLocal() as session:
        screener_service = ScreenerService(session)
        await screener_service.sync_all_discovery_data()
    logger.info("Weekly discovery data refresh completed.")


def start_scheduler():
    scheduler.add_job(
        refresh_all_tracked_assets,
        trigger=CronTrigger(
            hour=settings.data_refresh_hour,
            minute=settings.data_refresh_minute,
            timezone="Asia/Kolkata",
        ),
        id="daily_market_refresh",
        name="Daily market data refresh",
        replace_existing=True,
    )
    scheduler.add_job(
        refresh_discovery_data,
        trigger=CronTrigger(
            day_of_week="sun", hour=2, minute=0, timezone="Asia/Kolkata"
        ),
        id="weekly_discovery_refresh",
        name="Weekly discovery data refresh",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("Scheduler started.")


def stop_scheduler():
    scheduler.shutdown()
    logger.info("Scheduler stopped.")
