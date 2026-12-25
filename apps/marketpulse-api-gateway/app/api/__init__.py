from app.api.alerts import router as alerts_router
from app.api.insights import router as insights_router
from app.api.market import router as market_router
from app.api.portfolio import router as portfolio_router
from app.api.scenarios import router as scenarios_router

__all__ = [
    "alerts_router",
    "insights_router",
    "market_router",
    "portfolio_router",
    "scenarios_router",
]
