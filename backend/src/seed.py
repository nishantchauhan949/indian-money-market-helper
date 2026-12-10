import asyncio
from app.database import AsyncSessionLocal
from app.models.asset import Asset
from sqlalchemy.future import select


async def seed():
    async with AsyncSessionLocal() as session:
        assets = [
            Asset(
                identifier="NIFTY SMALLCAP 250",
                asset_type="INDEX",
                display_name="NIFTY SMALLCAP 250",
            ),
            Asset(
                identifier="NIFTY LARGEMIDCAP 250",
                asset_type="INDEX",
                display_name="NIFTY LARGEMIDCAP 250",
            ),
            Asset(
                identifier="122639",
                asset_type="MUTUAL_FUND",
                display_name="Parag Parikh Flexi Cap",
            ),
            Asset(
                identifier="118778",
                asset_type="MUTUAL_FUND",
                display_name="Nippon India Small Cap",
            ),
        ]
        for a in assets:
            existing = await session.execute(
                select(Asset).filter_by(identifier=a.identifier)
            )
            if not existing.scalars().first():
                session.add(a)
        await session.commit()
        print("Seeded assets")


if __name__ == "__main__":
    asyncio.run(seed())
