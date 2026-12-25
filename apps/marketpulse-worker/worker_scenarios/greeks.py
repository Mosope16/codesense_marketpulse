import math


def _normal_cdf(value: float) -> float:
    return 0.5 * (1.0 + math.erf(value / math.sqrt(2.0)))


def calculate_greeks(
    spot: float,
    strike: float,
    time_to_expiry: float,
    volatility: float,
    rate: float,
    option_type: str = "call",
) -> dict[str, float]:
    if spot <= 0 or strike <= 0:
        raise ValueError("Spot and strike must be positive")
    if time_to_expiry < 0 or volatility < 0:
        raise ValueError("Time and volatility must be non-negative")

    if time_to_expiry == 0:
        intrinsic = max(0.0, spot - strike) if option_type == "call" else max(0.0, strike - spot)
        return {"delta": 0.0, "gamma": 0.0, "vega": 0.0, "theta": 0.0, "rho": 0.0,
                "price": intrinsic}

    sqrt_t = math.sqrt(time_to_expiry)
    vol_sqrt_t = volatility * sqrt_t
    if vol_sqrt_t == 0:
        intrinsic = max(0.0, spot - strike) if option_type == "call" else max(0.0, strike - spot)
        return {"delta": 0.0, "gamma": 0.0, "vega": 0.0, "theta": 0.0, "rho": 0.0,
                "price": intrinsic}
    d1 = (math.log(spot / strike) + (rate + 0.5 * volatility ** 2) * time_to_expiry) / vol_sqrt_t
    d2 = d1 - vol_sqrt_t
    pdf = math.exp(-0.5 * d1 * d1) / math.sqrt(2.0 * math.pi)
    discount = math.exp(-rate * time_to_expiry)

    if option_type == "call":
        delta = _normal_cdf(d1)
        theta = (
            -(spot * pdf * volatility) / (2.0 * sqrt_t)
            - rate * strike * discount * _normal_cdf(d2)
        ) / 365.0
        rho = strike * time_to_expiry * discount * _normal_cdf(d2)
        price = spot * delta - strike * discount * _normal_cdf(d2)
    elif option_type == "put":
        delta = _normal_cdf(d1) - 1.0
        theta = (
            -(spot * pdf * volatility) / (2.0 * sqrt_t)
            + rate * strike * discount * _normal_cdf(-d2)
        ) / 365.0
        rho = -strike * time_to_expiry * discount * _normal_cdf(-d2)
        price = strike * discount * _normal_cdf(-d2) - spot * _normal_cdf(-d1)
    else:
        raise ValueError("option_type must be 'call' or 'put'")

    gamma = pdf / (spot * vol_sqrt_t)
    vega = spot * pdf * sqrt_t / 100.0

    return {
        "delta": delta,
        "gamma": gamma,
        "vega": vega,
        "theta": theta,
        "rho": rho,
        "price": price,
    }
