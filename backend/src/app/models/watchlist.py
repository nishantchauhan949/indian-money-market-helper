from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship
from app.database import Base


class Watchlist(Base):
    __tablename__ = "watchlists"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )  # nullable in v1
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="watchlists")
    items = relationship(
        "WatchlistAsset", back_populates="watchlist", cascade="all, delete-orphan"
    )


class WatchlistAsset(Base):
    __tablename__ = "watchlist_assets"

    id = Column(Integer, primary_key=True, index=True)
    watchlist_id = Column(
        Integer, ForeignKey("watchlists.id", ondelete="CASCADE"), nullable=False
    )
    asset_id = Column(
        Integer, ForeignKey("assets.id", ondelete="CASCADE"), nullable=False
    )
    is_benchmark = Column(Boolean, default=False)
    sort_order = Column(Integer, default=0)

    watchlist = relationship("Watchlist", back_populates="items")
    asset = relationship("Asset", back_populates="watchlist_items")

    __table_args__ = (
        UniqueConstraint("watchlist_id", "asset_id", name="uq_watchlist_asset"),
    )
