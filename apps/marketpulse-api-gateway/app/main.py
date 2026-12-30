from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from portfolio_shared.config import settings
from portfolio_shared.database import Base, engine

import app.models  # noqa: F401
from app.api.alerts import router as alerts_router
from app.api.insights import router as insights_router
from app.api.market import router as market_router
from app.api.portfolio import router as portfolio_router
from app.api.scenarios import router as scenarios_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(title="MarketPulse API Gateway", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(portfolio_router, prefix="/api")
app.include_router(market_router, prefix="/api")
app.include_router(insights_router, prefix="/api")
app.include_router(alerts_router, prefix="/api")
app.include_router(scenarios_router, prefix="/api")


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "healthy"}
