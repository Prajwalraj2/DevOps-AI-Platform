"""Base utilities for LangChain tools."""

from typing import Any

from src.clients.backend_client import (
    BackendAuthError,
    BackendError,
    BackendNotFoundError,
    BackendPermissionError,
)
from src.utils.logger import get_logger

logger = get_logger(__name__)


def format_error(error: Exception) -> str:
    """Format an error for the AI to understand and communicate to user."""
    if isinstance(error, BackendAuthError):
        return "I couldn't authenticate with the backend. Please try logging in again."
    elif isinstance(error, BackendPermissionError):
        return "You don't have permission to access this resource."
    elif isinstance(error, BackendNotFoundError):
        return "The requested resource was not found."
    elif isinstance(error, BackendError):
        return f"There was an error communicating with the backend: {str(error)}"
    else:
        logger.exception("Unexpected error in tool", error=str(error))
        return f"An unexpected error occurred: {str(error)}"


def format_service(service: dict[str, Any]) -> str:
    """Format a service for display."""
    return f"""- **{service.get('name', 'Unknown')}** (ID: {service.get('id', 'N/A')})
  - Status: {service.get('status', 'unknown')}
  - Tier: {service.get('tier', 'unknown')}
  - Description: {service.get('description', 'No description')}"""


def format_incident(incident: dict[str, Any]) -> str:
    """Format an incident for display."""
    return f"""- **{incident.get('title', 'Untitled')}** (ID: {incident.get('id', 'N/A')})
  - Severity: {incident.get('severity', 'unknown')}
  - Status: {incident.get('status', 'unknown')}
  - Created: {incident.get('createdAt', 'unknown')}"""


def format_deployment(deployment: dict[str, Any]) -> str:
    """Format a deployment for display."""
    return f"""- **{deployment.get('version', 'Unknown version')}** (ID: {deployment.get('id', 'N/A')})
  - Status: {deployment.get('status', 'unknown')}
  - Environment: {deployment.get('environment', 'unknown')}
  - Started: {deployment.get('startedAt', 'unknown')}"""
