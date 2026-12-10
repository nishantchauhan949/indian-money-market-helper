from sqlalchemy import Column, Integer, String, Float, DateTime, func
from app.database import Base


class DiscoveryMF(Base):
    __tablename__ = "discovery_mfs"

    id = Column(Integer, primary_key=True, index=True)
    identifier = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    fund_house = Column(String, index=True, nullable=False)
    category = Column(String, index=True, nullable=False)
    scheme_type = Column(String, nullable=False)
    returns_1y = Column(Float, nullable=True)
    returns_3y = Column(Float, nullable=True)
    returns_5y = Column(Float, nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class DiscoveryStock(Base):
    __tablename__ = "discovery_stocks"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    isin = Column(String, index=True, nullable=True)
    market_cap_category = Column(String, index=True, nullable=False)
    returns_1y = Column(Float, nullable=True)
    returns_3y = Column(Float, nullable=True)
    returns_5y = Column(Float, nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class DiscoveryIndex(Base):
    __tablename__ = "discovery_indices"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    returns_1y = Column(Float, nullable=True)
    returns_3y = Column(Float, nullable=True)
    returns_5y = Column(Float, nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class DiscoveryETF(Base):
    __tablename__ = "discovery_etfs"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    fund_house = Column(String, index=True, nullable=True)
    underlying_index = Column(String, nullable=True)
    returns_1y = Column(Float, nullable=True)
    returns_3y = Column(Float, nullable=True)
    returns_5y = Column(Float, nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
