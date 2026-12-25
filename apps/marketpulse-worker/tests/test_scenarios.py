from decimal import Decimal

from worker_scenarios.engine import run_monte_carlo
from worker_scenarios.greeks import calculate_greeks


def test_monte_carlo_basic():
    portfolio = [{"symbol": "SPY", "qty": 100, "avg_cost": 400}]
    params = {"shock": -0.10, "paths": 1000, "horizon_days": 30}
    result = run_monte_carlo(portfolio, params)

    assert "percentiles" in result
    assert "p5" in result["percentiles"]
    assert "p50" in result["percentiles"]
    assert "p95" in result["percentiles"]
    assert result["percentiles"]["p50"] < 0


def test_greeks_calculation():
    greeks = calculate_greeks(
        spot=100,
        strike=100,
        time_to_expiry=0.25,
        volatility=0.2,
        rate=0.05,
        option_type="call",
    )

    assert abs(greeks["delta"] - 0.57) < 0.05
    assert greeks["gamma"] > 0
    assert greeks["vega"] > 0
    assert greeks["theta"] < 0
