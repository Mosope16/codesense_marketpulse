"""Tests for Worker Base."""
import pytest
from unittest.mock import MagicMock, patch

from worker_base.tasks.example import process_data, send_notification, long_running_task


class TestExampleTasks:
    """Test example Celery tasks."""

    def test_process_data(self):
        """Test process_data task."""
        result = process_data({"name": "test", "value": 123})
        assert result["processed"] is True
        assert result["input_keys"] == ["name", "value"]
        assert result["output"]["name"] == "TEST"
        assert result["output"]["value"] == 123

    def test_send_notification(self):
        """Test send_notification task."""
        result = send_notification("user@example.com", "Hello World", "email")
        assert result["sent"] is True
        assert result["recipient"] == "user@example.com"
        assert result["channel"] == "email"
        assert result["message_id"].startswith("msg_")

    def test_send_notification_default_channel(self):
        """Test send_notification with default channel."""
        result = send_notification("user@example.com", "Hello World")
        assert result["channel"] == "email"

    def test_long_running_task(self):
        """Test long_running_task logic without Celery update_state."""
        # The long_running_task calls self.update_state which requires Celery context.
        # We test the logic by calling the original undecorated function directly with a mock self
        from unittest.mock import MagicMock

        mock_self = MagicMock()
        mock_self.request.id = "test-task-id"

        # Call the original undecorated function directly (bypassing Celery's __call__)
        # The function signature is: long_running_task(self, steps=10)
        result = long_running_task._decorated_fun(mock_self, 5)
        assert result["completed"] is True
        assert result["steps"] == 5
        assert mock_self.update_state.call_count == 5


class TestCeleryApp:
    """Test Celery app configuration."""

    def test_celery_app_exists(self):
        """Test that Celery app can be imported."""
        from worker import celery_app
        assert celery_app is not None
        assert celery_app.main == "worker-base"

    def test_celery_config(self):
        """Test Celery configuration."""
        from worker import celery_app
        from portfolio_shared.config import settings

        assert celery_app.conf.broker_url == settings.celery_broker_url
        assert celery_app.conf.result_backend == settings.celery_result_backend
        assert celery_app.conf.task_serializer == "json"
        assert celery_app.conf.accept_content == ["json"]
        assert celery_app.conf.result_serializer == "json"
        assert celery_app.conf.timezone == "UTC"
        assert celery_app.conf.enable_utc is True