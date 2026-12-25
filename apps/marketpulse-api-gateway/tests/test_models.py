from decimal import Decimal

from portfolio_shared.database import Base

from app.models.alerts import AlertRule, TriggeredAlert
from app.models.insights import AIInsight, NewsArticle
from app.models.portfolio import Portfolio, PortfolioPosition
from app.models.scenarios import ScenarioRun
from app.models.timescale import PortfolioSnapshot, PriceTick


def test_marketpulse_tables_are_registered():
    table_names = set(Base.metadata.tables)
    assert {"price_tick", "portfolio_snapshot", "portfolio_positions", "news_articles",
            "ai_insights", "alert_rules", "triggered_alerts", "scenario_runs"}.issubset(table_names)


def test_price_tick_has_symbol_timestamp_index():
    table = PriceTick.__table__
    assert table.name == "price_tick"
    assert any(
        set(index.columns.keys()) == {"symbol", "ts"}
        for index in table.indexes
    )


def test_portfolio_position_decimal_precision():
    position = PortfolioPosition(symbol="AAPL", qty=Decimal("10.5"), avg_cost=Decimal("150.25"))
    assert position.qty == Decimal("10.5")
    assert position.avg_cost == Decimal("150.25")


def test_portfolio_computed_properties_use_decimal():
    position = PortfolioPosition(symbol="AAPL", qty=Decimal("10"), avg_cost=Decimal("100"))
    portfolio = Portfolio(owner_id="user-1", positions=[position], cash=Decimal("500"))

    assert portfolio.market_value(Decimal("120")) == Decimal("1200")
    assert portfolio.unrealized_pnl(Decimal("120")) == Decimal("200")
    assert portfolio.total_value(Decimal("120")) == Decimal("1700")


def test_regular_model_classes_exist():
    assert AlertRule.__tablename__ == "alert_rules"
    assert TriggeredAlert.__tablename__ == "triggered_alerts"
    assert NewsArticle.__tablename__ == "news_articles"
    assert AIInsight.__tablename__ == "ai_insights"
    assert ScenarioRun.__tablename__ == "scenario_runs"
