import math
import random
from decimal import Decimal
from typing import Iterable


def _percentile(values: list[float], percentile: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    position = (len(ordered) - 1) * percentile
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return ordered[lower]
    fraction = position - lower
    return ordered[lower] * (1.0 - fraction) + ordered[upper] * fraction


def _base_value(portfolio: Iterable[dict]) -> float:
    total = 0.0
    for position in portfolio:
        qty = float(position.get("qty", 0))
        avg_cost = float(position.get("avg_cost", 0))
        total += qty * avg_cost
    return total


def run_monte_carlo(portfolio: list[dict], params: dict) -> dict:
    paths = max(1, int(params.get("paths", 1000)))
    horizon_days = max(1, int(params.get("horizon_days", 30)))
    annual_volatility = float(params.get("volatility", 0.20))
    shock = float(params.get("shock", 0.0))
    base_value = _base_value(portfolio)

    if base_value <= 0:
        base_value = sum(float(position.get("qty", 0)) for position in portfolio)

    horizon_years = horizon_days / 365.0
    pnl_by_path: list[float] = []

    for _ in range(paths):
        z = random.gauss(0.0, 1.0)
        drift = shock + float(params.get("drift", 0.0))
        terminal_multiple = math.exp(
            (drift - 0.5 * annual_volatility ** 2) * horizon_years
            + annual_volatility * math.sqrt(horizon_years) * z
        )
        pnl_by_path.append(base_value * (terminal_multiple - 1.0))

    return {
        "percentiles": {
            "p5": _percentile(pnl_by_path, 0.05),
            "p50": _percentile(pnl_by_path, 0.50),
            "p95": _percentile(pnl_by_path, 0.95),
        },
        "mean": sum(pnl_by_path) / len(pnl_by_path),
        "paths": paths,
        "horizon_days": horizon_days,
    }


def run_historical_simulation(portfolio: list[dict], params: dict) -> dict:
    base_value = _base_value(portfolio)
    returns = [float(value) for value in params.get("historical_returns", [])]
    if not returns:
        returns = [float(params.get("default_return", 0.0))]

    iterations = max(1, int(params.get("paths", 1000)))
    horizon = max(1, int(params.get("horizon_days", 30)))
    pnl_by_path = []
    for _ in range(iterations):
        compound = 1.0
        for _ in range(horizon):
            compound *= 1.0 + random.choice(returns)
        pnl_by_path.append(base_value * (compound - 1.0))

    return {
        "percentiles": {
            "p5": _percentile(pnl_by_path, 0.05),
            "p50": _percentile(pnl_by_path, 0.50),
            "p95": _percentile(pnl_by_path, 0.95),
        },
        "mean": sum(pnl_by_path) / len(pnl_by_path),
        "paths": iterations,
    }


def run_stress_test(portfolio: list[dict], params: dict) -> dict:
    base_value = _base_value(portfolio)
    shocks = params.get("shocks", {})
    equity_shock = float(shocks.get("equity", params.get("shock", 0.0)))
    volatility_shock = float(shocks.get("volatility", 0.0))
    rate_shock = float(shocks.get("rates", 0.0))
    tail_shock = float(shocks.get("tail", 0.0))

    pnl = base_value * (
        equity_shock
        - volatility_shock * 0.15
        - rate_shock * 0.10
        - abs(tail_shock)
    )
    stressed_value = base_value + pnl

    return {
        "base_value": base_value,
        "stressed_value": stressed_value,
        "pnl": pnl,
        "applied_shocks": {
            "equity": equity_shock,
            "volatility": volatility_shock,
            "rates": rate_shock,
            "tail": tail_shock,
        },
    }
