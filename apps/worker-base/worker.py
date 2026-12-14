# apps/worker-base/worker.py
"""Celery worker entry point."""
import os
from celery import Celery
from celery.signals import worker_init, worker_shutdown, task_prerun, task_postrun, task_failure

from portfolio_shared.config import settings
from portfolio_shared.logging import setup_logging, get_logger
from portfolio_shared.tracing import setup_tracing
from portfolio_shared.metrics import setup_metrics

logger = get_logger(__name__)

# Create Celery app
celery_app = Celery("worker-base")

celery_app.conf.update(
    broker_url=settings.celery_broker_url,
    result_backend=settings.celery_result_backend,
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=300,
    task_soft_time_limit=240,
    worker_prefetch_multiplier=4,
    worker_max_tasks_per_child=1000,
    result_expires=3600,
    beat_schedule={},
)

# Auto-discover tasks
celery_app.autodiscover_tasks(["worker_base.tasks"])


@worker_init.connect
def init_worker(**kwargs):
    """Initialize worker on startup."""
    setup_logging()
    setup_tracing()
    setup_metrics()
    logger.info("worker_starting", worker_pid=os.getpid())


@worker_shutdown.connect
def shutdown_worker(**kwargs):
    """Clean up on worker shutdown."""
    logger.info("worker_shutting_down", worker_pid=os.getpid())


@task_prerun.connect
def task_prerun_handler(task_id, task, *args, **kwargs):
    """Log task start."""
    logger.info("task_started", task_id=task_id, task_name=task.name)


@task_postrun.connect
def task_postrun_handler(task_id, task, *args, **kwargs):
    """Log task completion."""
    logger.info("task_completed", task_id=task_id, task_name=task.name)


@task_failure.connect
def task_failure_handler(task_id, task, *args, **kwargs):
    """Log task failure."""
    logger.error("task_failed", task_id=task_id, task_name=task.name)


@celery_app.task(bind=True, name="worker_base.health_check")
def health_check(self):
    """Health check task."""
    return {"status": "healthy", "worker": self.request.hostname}


if __name__ == "__main__":
    celery_app.start()