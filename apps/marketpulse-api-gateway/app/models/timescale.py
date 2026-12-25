from datetime import UTC, datetime
from decimal import Decimal

from portfolio_shared.database import Base
from sqlalchemy import BigInteger, DateTime, Index, Numeric, String
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column


DECIMAL_PRECISION = (38, 18)


class PriceTick(Base):
    """One-minute or provider tick partitioned by timestamp in TimescaleDB."""

    __tablename__ = "price_tick"

    symbol: Mapped[str] = mapped_column(String(32), primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    bid: Mapped[Decimal] = mapped_column(Numeric(*DECIMAL_PRECISION), nullable=False)
    ask: Mapped[Decimal] = mapped_column(Numeric(*DECIMAL_PRECISION), nullable=False)
    last: Mapped[Decimal] = mapped_column(Numeric(*DECIMAL_PRECISION), nullable=False)
    volume: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)

    __table_args__ = (
        Index("ix_price_tick_symbol_ts", "symbol", "ts"),
    )


class PortfolioSnapshot(Base):
    """Point-in-time portfolio value partitioned by timestamp in TimescaleDB."""

    __tablename__ = "portfolio_snapshot"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    ts: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), primary_key=True, default=lambda: datetime.now(UTC)
    )
    total_value: Mapped[Decimal] = mapped_column(Numeric(*DECIMAL_PRECISION), nullable=False)
    cash: Mapped[Decimal] = mapped_column(Numeric(*DECIMAL_PRECISION), nullable=False)
    pnl_unrealized: Mapped[Decimal] = mapped_column(Numeric(*DECIMAL_PRECISION), nullable=False)

    __table_args__ = (
        Index("ix_portfolio_snapshot_user_ts", "user_id", "ts"),
    )
