# apps/worker-base/worker_base/tasks/example.py
"""Example tasks for demonstration."""
from celery import shared_task
from portfolio_shared.logging import get_logger

logger = get_logger(__name__)


@shared_task(bind=True, name="worker_base.tasks.example.process_data")
def process_data(self, data: dict) -> dict:
    """Process data asynchronously."""
    logger.info("processing_data", task_id=self.request.id, data_keys=list(data.keys()))

    # Simulate processing
    result = {
        "processed": True,
        "input_keys": list(data.keys()),
        "output": {k: str(v).upper() if isinstance(v, str) else v for k, v in data.items()},
    }

    logger.info("data_processed", task_id=self.request.id, output_keys=list(result["output"].keys()))
    return result


@shared_task(bind=True, name="worker_base.tasks.example.send_notification")
def send_notification(self, recipient: str, message: str, channel: str = "email") -> dict:
    """Send notification asynchronously."""
    logger.info("sending_notification", task_id=self.request.id, recipient=recipient, channel=channel)

    # Simulate sending notification
    result = {
        "sent": True,
        "recipient": recipient,
        "channel": channel,
        "message_id": f"msg_{self.request.id}",
    }

    logger.info("notification_sent", task_id=self.request.id, **result)
    return result


@shared_task(bind=True, name="worker_base.tasks.example.long_running_task")
def long_running_task(self, steps: int = 10) -> dict:
    """Long running task with progress updates."""
    logger.info("long_task_started", task_id=self.request.id, total_steps=steps)

    for i in range(steps):
        # Update progress
        self.update_state(state="PROGRESS", meta={"current": i + 1, "total": steps})
        logger.debug("long_task_progress", task_id=self.request.id, step=i + 1, total=steps)

    result = {"completed": True, "steps": steps}
    logger.info("long_task_completed", task_id=self.request.id, **result)
    return result