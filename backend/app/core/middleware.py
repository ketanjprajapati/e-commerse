import logging
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware

from app.core.logging import request_id_ctx

logger = logging.getLogger(__name__)


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Assigns a request ID per HTTP call, propagates it to logs, and emits access telemetry."""

    async def dispatch(self, request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        token = request_id_ctx.set(request_id)
        start_time = time.perf_counter()

        try:
            response = await call_next(request)
            duration = time.perf_counter() - start_time
            response.headers["X-Request-ID"] = request_id
            logger.info(
                "%s %s status=%s duration=%.3fs",
                request.method,
                request.url.path,
                response.status_code,
                duration,
            )
            return response
        finally:
            request_id_ctx.reset(token)
