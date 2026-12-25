"""Create MarketPulse TimescaleDB and portfolio tables.

Revision ID: 20261221_marketpulse
Revises: 
Create Date: 2026-12-21
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20261221_marketpulse"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS timescaledb")

    op.create_table(
        "price_tick",
        sa.Column("symbol", sa.String(length=32), nullable=False),
        sa.Column("ts", sa.DateTime(timezone=True), nullable=False),
        sa.Column("bid", sa.Numeric(38, 18), nullable=False),
        sa.Column("ask", sa.Numeric(38, 18), nullable=False),
        sa.Column("last", sa.Numeric(38, 18), nullable=False),
        sa.Column("volume", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("symbol", "ts"),
    )
    op.create_index("ix_price_tick_symbol_ts", "price_tick", ["symbol", "ts"])

    op.create_table(
        "portfolio_snapshot",
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("ts", sa.DateTime(timezone=True), nullable=False),
        sa.Column("total_value", sa.Numeric(38, 18), nullable=False),
        sa.Column("cash", sa.Numeric(38, 18), nullable=False),
        sa.Column("pnl_unrealized", sa.Numeric(38, 18), nullable=False),
        sa.PrimaryKeyConstraint("user_id", "ts"),
    )
    op.create_index("ix_portfolio_snapshot_user_ts", "portfolio_snapshot", ["user_id", "ts"])

    op.create_table(
        "portfolio_positions",
        sa.Column("id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("symbol", sa.String(length=32), nullable=False),
        sa.Column("qty", sa.Numeric(38, 18), nullable=False),
        sa.Column("avg_cost", sa.Numeric(38, 18), nullable=False),
        sa.Column("opened_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "symbol", name="uq_portfolio_position_user_symbol"),
    )
    op.create_index("ix_portfolio_positions_user", "portfolio_positions", ["user_id"])

    op.create_table(
        "news_articles",
        sa.Column("id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("source", sa.String(length=255), nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column("title", sa.String(length=512), nullable=False),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("symbols", sa.JSON(), nullable=False),
        sa.Column("sentiment", sa.Float(), nullable=True),
        sa.Column("ts", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("url"),
    )
    op.create_index("ix_news_articles_ts", "news_articles", ["ts"])

    op.create_table(
        "ai_insights",
        sa.Column("id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("type", sa.String(length=64), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("evidence_refs", sa.JSON(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ai_insights_user_created", "ai_insights", ["user_id", "created_at"])
    op.create_index("ix_ai_insights_type", "ai_insights", ["type"])

    op.create_table(
        "alert_rules",
        sa.Column("id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("condition_expr", sa.JSON(), nullable=False),
        sa.Column("channels", sa.JSON(), nullable=False),
        sa.Column("cooldown_seconds", sa.Integer(), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_alert_rules_user_enabled", "alert_rules", ["user_id", "enabled"])

    op.create_table(
        "triggered_alerts",
        sa.Column("id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("rule_id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("channels_sent", sa.JSON(), nullable=False),
        sa.ForeignKeyConstraint(["rule_id"], ["alert_rules.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_triggered_alerts_user_sent", "triggered_alerts", ["user_id", "sent_at"])
    op.create_index("ix_triggered_alerts_rule", "triggered_alerts", ["rule_id"])

    op.create_table(
        "scenario_runs",
        sa.Column("id", postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("params", sa.JSON(), nullable=False),
        sa.Column("results", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_scenario_runs_user_created", "scenario_runs", ["user_id", "created_at"])

    op.execute("SELECT create_hypertable('price_tick', 'ts', chunk_time_interval => INTERVAL '1 day', if_not_exists => TRUE)")
    op.execute("SELECT create_hypertable('portfolio_snapshot', 'ts', chunk_time_interval => INTERVAL '1 day', if_not_exists => TRUE)")

    op.execute("ALTER TABLE price_tick SET (timescaledb.compress, timescaledb.compress_segmentby = 'symbol')")
    op.execute("ALTER TABLE portfolio_snapshot SET (timescaledb.compress, timescaledb.compress_segmentby = 'user_id')")
    op.execute("SELECT add_compression_policy('price_tick', INTERVAL '7 days', if_not_exists => TRUE)")
    op.execute("SELECT add_compression_policy('portfolio_snapshot', INTERVAL '7 days', if_not_exists => TRUE)")


def downgrade() -> None:
    op.execute("SELECT remove_compression_policy('portfolio_snapshot', if_exists => TRUE)")
    op.execute("SELECT remove_compression_policy('price_tick', if_exists => TRUE)")

    op.drop_table("scenario_runs")
    op.drop_table("triggered_alerts")
    op.drop_table("alert_rules")
    op.drop_table("ai_insights")
    op.drop_table("news_articles")
    op.drop_table("portfolio_positions")
    op.drop_table("portfolio_snapshot")
    op.drop_table("price_tick")
