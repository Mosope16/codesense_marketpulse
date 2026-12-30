# src/portfolio_shared/celery_app.py
from celery import Celery
from portfolio_shared.config import settings


def _normalize_redis_url(url: str) -> str:
    if url.startswith("rediss://") and "ssl_cert_reqs=" not in url:
        separator = "&" if "?" in url else "?"
        return f"{url}{separator}ssl_cert_reqs=CERT_REQUIRED"
    return url


def create_celery_app(app_name: str = "portfolio") -> Celery:
    broker_url = _normalize_redis_url(str(settings.celery_broker_url or settings.redis_url))
    result_backend = _normalize_redis_url(str(settings.celery_result_backend or settings.redis_url))

    celery_app = Celery(
        app_name,
        broker=broker_url,
        backend=result_backend,
        include=[],
    )

    celery_app.conf.update(
        task_track_started=settings.celery_task_track_started,
        task_time_limit=settings.celery_task_time_limit,
        task_acks_late=True,
        worker_prefetch_multiplier=1,
        task_serializer="json",
        result_serializer="json",
        accept_content=["json"],
        timezone="UTC",
        enable_utc=True,
    )

    return celery_app


celery_app = create_celery_app()