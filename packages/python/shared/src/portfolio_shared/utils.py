# src/portfolio_shared/utils.py
"""Common utilities for portfolio projects."""
import hashlib
import json
import re
import secrets
import string
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from functools import wraps
from typing import Any, Callable, Dict, Generator, List, Optional, TypeVar, Union
from uuid import UUID, uuid4

import structlog

logger = structlog.get_logger(__name__)

T = TypeVar("T")


def generate_id() -> str:
    """Generate a unique ID using UUID4."""
    return str(uuid4())


def generate_short_id(length: int = 8) -> str:
    """Generate a short random ID."""
    alphabet = string.ascii_lowercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def generate_api_key(prefix: str = "pk", length: int = 32) -> str:
    """Generate an API key with prefix."""
    key = secrets.token_urlsafe(length)
    return f"{prefix}_{key}"


def hash_string(value: str, algorithm: str = "sha256") -> str:
    """Hash a string using the specified algorithm."""
    hasher = hashlib.new(algorithm)
    hasher.update(value.encode("utf-8"))
    return hasher.hexdigest()


def slugify(value: str, max_length: int = 100) -> str:
    """Convert string to URL-friendly slug."""
    value = re.sub(r"[^\w\s-]", "", value.lower())
    value = re.sub(r"[-\s]+", "-", value)
    return value[:max_length].strip("-")


def truncate(text: str, max_length: int = 100, suffix: str = "...") -> str:
    """Truncate text to max length."""
    if len(text) <= max_length:
        return text
    return text[: max_length - len(suffix)] + suffix


def mask_sensitive(value: str, visible_chars: int = 4, mask_char: str = "*") -> str:
    """Mask sensitive data for logging."""
    if len(value) <= visible_chars * 2:
        return mask_char * len(value)
    return value[:visible_chars] + mask_char * (len(value) - visible_chars * 2) + value[-visible_chars:]


def parse_bool(value: Union[str, bool, None], default: bool = False) -> bool:
    """Parse a value to boolean."""
    if isinstance(value, bool):
        return value
    if value is None:
        return default
    return value.lower() in ("true", "1", "yes", "on")


def safe_json_loads(value: str, default: Optional[Any] = None) -> Any:
    """Safely parse JSON string."""
    try:
        return json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return default


def safe_json_dumps(value: Any, default: str = "{}") -> str:
    """Safely serialize to JSON string."""
    try:
        return json.dumps(value, default=str)
    except (TypeError, ValueError):
        return default


def flatten_dict(d: Dict[str, Any], parent_key: str = "", sep: str = ".") -> Dict[str, Any]:
    """Flatten nested dictionary."""
    items = []
    for k, v in d.items():
        new_key = f"{parent_key}{sep}{k}" if parent_key else k
        if isinstance(v, dict):
            items.extend(flatten_dict(v, new_key, sep=sep).items())
        else:
            items.append((new_key, v))
    return dict(items)


def chunk_list(lst: List[T], size: int) -> Generator[List[T], None, None]:
    """Yield successive chunks from list."""
    for i in range(0, len(lst), size):
        yield lst[i : i + size]


def retry(
    max_attempts: int = 3,
    delay: float = 1.0,
    backoff: float = 2.0,
    exceptions: tuple = (Exception,),
):
    """Retry decorator with exponential backoff."""
    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> T:
            attempt = 0
            current_delay = delay
            while attempt < max_attempts:
                try:
                    return func(*args, **kwargs)
                except exceptions as e:
                    attempt += 1
                    if attempt == max_attempts:
                        logger.error(
                            "retry_exhausted",
                            function=func.__name__,
                            attempts=attempt,
                            error=str(e),
                        )
                        raise
                    logger.warning(
                        "retry_attempt",
                        function=func.__name__,
                        attempt=attempt,
                        max_attempts=max_attempts,
                        delay=current_delay,
                        error=str(e),
                    )
                    time.sleep(current_delay)
                    current_delay *= backoff
            raise RuntimeError("unreachable")
        return wrapper
    return decorator


async def async_retry(
    max_attempts: int = 3,
    delay: float = 1.0,
    backoff: float = 2.0,
    exceptions: tuple = (Exception,),
):
    """Async retry decorator with exponential backoff."""
    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @wraps(func)
        async def wrapper(*args: Any, **kwargs: Any) -> T:
            attempt = 0
            current_delay = delay
            while attempt < max_attempts:
                try:
                    return await func(*args, **kwargs)
                except exceptions as e:
                    attempt += 1
                    if attempt == max_attempts:
                        logger.error(
                            "retry_exhausted",
                            function=func.__name__,
                            attempts=attempt,
                            error=str(e),
                        )
                        raise
                    logger.warning(
                        "retry_attempt",
                        function=func.__name__,
                        attempt=attempt,
                        max_attempts=max_attempts,
                        delay=current_delay,
                        error=str(e),
                    )
                    await asyncio.sleep(current_delay)
                    current_delay *= backoff
            raise RuntimeError("unreachable")
        return wrapper
    return decorator


@contextmanager
def timer(name: str) -> Generator[None, None, None]:
    """Context manager for timing operations."""
    start = time.perf_counter()
    try:
        yield
    finally:
        elapsed = time.perf_counter() - start
        logger.debug("timer", name=name, elapsed_ms=round(elapsed * 1000, 2))


def utc_now() -> datetime:
    """Get current UTC datetime."""
    return datetime.now(timezone.utc)


def format_datetime(dt: datetime) -> str:
    """Format datetime as ISO 8601 UTC string."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


def parse_datetime(value: str) -> Optional[datetime]:
    """Parse ISO 8601 datetime string."""
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None


def is_valid_uuid(value: str) -> bool:
    """Check if string is a valid UUID."""
    try:
        UUID(value)
        return True
    except (ValueError, TypeError):
        return False


class RateLimiter:
    """Simple in-memory rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.requests: Dict[str, List[float]] = {}

    def is_allowed(self, key: str) -> bool:
        """Check if request is allowed."""
        now = time.time()
        window_start = now - self.window_seconds

        if key not in self.requests:
            self.requests[key] = []

        # Clean old requests
        self.requests[key] = [t for t in self.requests[key] if t > window_start]

        if len(self.requests[key]) >= self.max_requests:
            return False

        self.requests[key].append(now)
        return True

    def get_retry_after(self, key: str) -> int:
        """Get seconds until next request allowed."""
        if key not in self.requests or not self.requests[key]:
            return 0
        oldest = min(self.requests[key])
        return max(0, int(oldest + self.window_seconds - time.time()) + 1)


import asyncio