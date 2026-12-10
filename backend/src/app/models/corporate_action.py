from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Date,
    DateTime,
    ForeignKey,
    Index,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship
from app.database import Base


class CorporateAction(Base):
    __tablename__ = "corporate_actions"

    id = Column(Integer, primary_key=True, index=True)
    asset_id = Column(
        Integer, ForeignKey("assets.id", ondelete="CASCADE"), nullable=False
    )
    ex_date = Column(Date, nullable=False)
    action_type = Column(String, nullable=False)  # BONUS | SPLIT
    subject_text = Column(String, nullable=False)
    multiplier = Column(Float, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    asset = relationship("Asset", back_populates="corporate_actions")

    __table_args__ = (
        Index("ix_corporate_actions_asset", "asset_id"),
        UniqueConstraint(
            "asset_id",
            "ex_date",
            "action_type",
            name="uq_corporate_actions_asset_exdate_type",
        ),
    )
