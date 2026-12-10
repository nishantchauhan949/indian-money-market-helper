from sqlalchemy import Column, Integer, String, Date, DateTime, UniqueConstraint, func
from sqlalchemy.orm import relationship
from app.database import Base


class Asset(Base):
    __tablename__ = "assets"

    id = Column(Integer, primary_key=True, index=True)
    identifier = Column(String, index=True, nullable=False)
    asset_type = Column(
        String, index=True, nullable=False
    )  # "STOCK | INDEX | MUTUAL_FUND"
    display_name = Column(String, nullable=False)
    fund_house = Column(String, nullable=True)
    scheme_category = Column(String, nullable=True)
    scheme_type = Column(String, nullable=True)
    isin_growth = Column(String, nullable=True)
    data_start_date = Column(Date, nullable=True)
    data_end_date = Column(Date, nullable=True)
    last_fetched_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    prices = relationship("Price", back_populates="asset", cascade="all, delete-orphan")
    corporate_actions = relationship(
        "CorporateAction", back_populates="asset", cascade="all, delete-orphan"
    )
    watchlist_items = relationship(
        "WatchlistAsset", back_populates="asset", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("identifier", "asset_type", name="uq_asset_identifier_type"),
    )
