from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation

from app.market.models import PriceTick


def _decimal(value: object, default: str = "0") -> Decimal:
    try:
        return Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return Decimal(default)


def normalize_tick(raw: dict[str, object], provider: str) -> PriceTick:
    del provider
    symbol = str(raw["symbol"])
    timestamp = raw["timestamp"]
    if isinstance(timestamp, str):
        timestamp = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    elif not isinstance(timestamp, datetime):
        timestamp = datetime.now(UTC)

    last = _decimal(raw.get("last", raw.get("price", 0)))
    bid = _decimal(raw.get("bid", last))
    ask = _decimal(raw.get("ask", last))

    try:
        volume = int(raw.get("volume", 0) or 0)
    except (TypeError, ValueError):
        volume = 0

    return PriceTick(
        symbol=symbol,
        timestamp=timestamp,
        bid=bid,
        ask=ask,
        last=last,
        volume=volume,
    )
