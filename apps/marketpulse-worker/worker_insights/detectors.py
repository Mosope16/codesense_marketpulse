from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True, slots=True)
class AnomalyResult:
    is_anomaly: bool
    ratio: float
    detail: str


def detect_volume_anomaly(
    current_volume: int,
    avg_volume: int,
    threshold: float = 2.5,
) -> AnomalyResult:
    if avg_volume <= 0:
        return AnomalyResult(False, 0.0, "Average volume is zero")
    ratio = current_volume / avg_volume
    return AnomalyResult(
        ratio >= threshold,
        float(ratio),
        f"Volume ratio {ratio:.2f}x exceeds threshold {threshold:.2f}x"
        if ratio >= threshold
        else f"Volume ratio {ratio:.2f}x is below threshold",
    )


def detect_price_anomaly(
    current: Decimal,
    sma: Decimal,
    std: Decimal,
    threshold: Decimal = Decimal("2.5"),
) -> AnomalyResult:
    current = Decimal(str(current))
    sma = Decimal(str(sma))
    std = Decimal(str(std))
    threshold = Decimal(str(threshold))
    if std <= 0:
        return AnomalyResult(False, 0.0, "Price standard deviation is zero")
    z_score = abs((current - sma) / std)
    ratio = float(z_score)
    return AnomalyResult(
        z_score >= threshold,
        ratio,
        f"Price z-score {z_score:.2f} exceeds threshold {threshold}",
    )


def detect_correlation_breakdown(
    symbol: str,
    peer_symbols: list[str],
    window: int,
    threshold: float = 0.5,
) -> AnomalyResult:
    del symbol, peer_symbols, window
    return AnomalyResult(
        False,
        0.0,
        f"Correlation breakdown requires a historical peer matrix (threshold {threshold})",
    )
