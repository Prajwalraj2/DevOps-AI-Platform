"""Health check endpoints."""

from fastapi import APIRouter

from src.api.schemas.common import HealthResponse
from src.config import get_settings

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Check if the service is healthy."""
    settings = get_settings()
    return HealthResponse(
        status="healthy",
        version="0.1.0",
        environment=settings.environment,
    )


@router.get("/ready")
async def readiness_check() -> dict[str, str]:
    """Check if the service is ready to accept requests."""
    # TODO: Add checks for dependencies (DB, Redis, LLM providers)
    return {"status": "ready"}
