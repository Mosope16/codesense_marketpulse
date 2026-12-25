from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

from portfolio_shared.database import Base
from sqlalchemy import DateTime, Index, Numeric, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column


class PortfolioPosition(Base):
    __tablename__ = "portfolio_positions"

    id: Mapped[str] = mapped_column(
        PG_UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid4())
    )
    user_id: Mapped[str] = mapped_column(String(64), nullable=False)
    symbol: Mapped[str] = mapped_column(String(32), nullable=False)
    qty: Mapped[Decimal] = mapped_column(Numeric(38, 18), nullable=False)
    avg_cost: Mapped[Decimal] = mapped_column(Numeric(38, 18), nullable=False)
    opened_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )

    __table_args__ = (
        UniqueConstraint("user_id", "symbol", name="uq_portfolio_position_user_symbol"),
        Index("ix_portfolio_positions_user", "user_id"),
    )


class Portfolio:
    """Computed portfolio view; not a database table."""

    def __init__(
        self,
        owner_id: str,
        positions: list[PortfolioPosition] | None = None,
        cash: Decimal = Decimal("0"),
    ) -> None:
        self.owner_id = owner_id
        self.positions = positions or []
        self.cash = cash

    def market_value(self, prices: Decimal | dict[str, Decimal]) -> Decimal:
        if isinstance(prices, Decimal):
            return sum(
                (position.qty * prices for position in self.positions),
                start=Decimal("0"),
            )
        return sum(
            (position.qty * prices.get(position.symbol, Decimal("0")) for position in self.positions),
            start=Decimal("0"),
        )

    def unrealized_pnl(self, prices: Decimal | dict[str, Decimal]) -> Decimal:
        if isinstance(prices, Decimal):
            return sum(
                (position.qty * (prices - position.avg_cost) for position in self.positions),
                start=Decimal("0"),
            )
        return sum(
            (
                position.qty
                * (prices.get(position.symbol, Decimal("0")) - position.avg_cost)
                for position in self.positions
            ),
            start=Decimal("0"),
        )

    def total_value(self, prices: Decimal | dict[str, Decimal]) -> Decimal:
        return self.cash + self.market_value(prices)

    def total_return_pct(self, prices: Decimal | dict[str, Decimal]) -> Decimal:
        cost_basis = sum(
            (position.qty * position.avg_cost for position in self.positions),
            start=Decimal("0"),
        )
        if cost_basis == 0:
            return Decimal("0")
        return self.unrealized_pnl(prices) / cost_basis * Decimal("100")
