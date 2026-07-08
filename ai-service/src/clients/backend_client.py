"""HTTP client for the Node.js backend API.

This client is designed to be easily extended for production:
- Currently uses internal API key for development
- Can be updated to pass user JWT for production RBAC
"""

from typing import Any

import httpx

from src.config import get_settings
from src.utils.logger import get_logger

logger = get_logger(__name__)


class BackendClient:
    """
    Async HTTP client for calling the Node.js backend API.

    Authentication modes:
    - Development: Uses internal API key (INTERNAL_API_KEY)
    - Production: Pass user's JWT token for full RBAC support
    """

    def __init__(
        self,
        base_url: str | None = None,
        timeout: int | None = None,
        auth_token: str | None = None,  # User's JWT for production
    ):
        settings = get_settings()
        self.base_url = base_url or settings.backend_api_url
        self.timeout = timeout or settings.backend_api_timeout
        self.auth_token = auth_token  # For future: user's JWT

        # For development: use internal API key
        self.internal_api_key = settings.internal_api_key

    def _get_headers(self, workspace_id: str | None = None) -> dict[str, str]:
        """Build request headers with authentication."""
        headers = {
            "Content-Type": "application/json",
        }

        # Production: Use user's JWT token
        if self.auth_token:
            headers["Authorization"] = f"Bearer {self.auth_token}"

        # Development: Use internal API key
        elif self.internal_api_key:
            headers["x-api-key"] = self.internal_api_key

        # Add workspace context
        if workspace_id:
            headers["x-workspace-id"] = workspace_id

        return headers

    async def _request(
        self,
        method: str,
        endpoint: str,
        workspace_id: str | None = None,
        params: dict[str, Any] | None = None,
        json: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Make an HTTP request to the backend."""
        url = f"{self.base_url}{endpoint}"
        headers = self._get_headers(workspace_id)

        logger.debug(
            "Backend request",
            method=method,
            endpoint=endpoint,
            workspace_id=workspace_id,
        )

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.request(
                method=method,
                url=url,
                headers=headers,
                params=params,
                json=json,
            )

            # Handle errors
            if response.status_code == 401:
                logger.error("Authentication failed with backend")
                raise BackendAuthError("Authentication failed")
            elif response.status_code == 403:
                logger.warning("Permission denied by backend")
                raise BackendPermissionError("Permission denied")
            elif response.status_code == 404:
                logger.warning("Resource not found", endpoint=endpoint)
                raise BackendNotFoundError("Resource not found")
            elif response.status_code >= 400:
                logger.error(
                    "Backend error",
                    status=response.status_code,
                    body=response.text[:500],
                )
                raise BackendError(f"Backend error: {response.status_code}")

            return response.json()

    # ==================== Services ====================

    async def get_services(
        self,
        workspace_id: str,
        status: str | None = None,
        tier: str | None = None,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """Get all services in a workspace."""
        params = {"limit": limit}
        if status:
            params["status"] = status
        if tier:
            params["tier"] = tier

        response = await self._request(
            "GET",
            "/services",
            workspace_id=workspace_id,
            params=params,
        )
        return response.get("data", [])

    async def get_service(
        self,
        service_id: str,
        workspace_id: str,
    ) -> dict[str, Any]:
        """Get a specific service by ID."""
        response = await self._request(
            "GET",
            f"/services/{service_id}",
            workspace_id=workspace_id,
        )
        return response.get("data", {})

    # ==================== Incidents ====================

    async def get_incidents(
        self,
        workspace_id: str,
        status: str | None = None,
        severity: str | None = None,
        service_id: str | None = None,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """Get incidents in a workspace."""
        params = {"limit": limit}
        if status:
            params["status"] = status
        if severity:
            params["severity"] = severity
        if service_id:
            params["serviceId"] = service_id

        response = await self._request(
            "GET",
            "/incidents",
            workspace_id=workspace_id,
            params=params,
        )
        return response.get("data", [])

    async def get_incident(
        self,
        incident_id: str,
        workspace_id: str,
    ) -> dict[str, Any]:
        """Get a specific incident by ID."""
        response = await self._request(
            "GET",
            f"/incidents/{incident_id}",
            workspace_id=workspace_id,
        )
        return response.get("data", {})

    # ==================== Deployments ====================

    async def get_deployments(
        self,
        workspace_id: str,
        status: str | None = None,
        service_id: str | None = None,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """Get deployments in a workspace."""
        params = {"limit": limit}
        if status:
            params["status"] = status
        if service_id:
            params["serviceId"] = service_id

        response = await self._request(
            "GET",
            "/deployments",
            workspace_id=workspace_id,
            params=params,
        )
        return response.get("data", [])

    async def get_deployment(
        self,
        deployment_id: str,
        workspace_id: str,
    ) -> dict[str, Any]:
        """Get a specific deployment by ID."""
        response = await self._request(
            "GET",
            f"/deployments/{deployment_id}",
            workspace_id=workspace_id,
        )
        return response.get("data", {})


# Custom exceptions
class BackendError(Exception):
    """Base exception for backend errors."""

    pass


class BackendAuthError(BackendError):
    """Authentication failed."""

    pass


class BackendPermissionError(BackendError):
    """Permission denied."""

    pass


class BackendNotFoundError(BackendError):
    """Resource not found."""

    pass


# Singleton instance for simple usage
_client: BackendClient | None = None


def get_backend_client(auth_token: str | None = None) -> BackendClient:
    """
    Get a backend client instance.

    Args:
        auth_token: Optional user JWT for production RBAC

    Returns:
        BackendClient instance
    """
    global _client

    # If auth_token provided, create new client with user context
    if auth_token:
        return BackendClient(auth_token=auth_token)

    # Otherwise, use/create singleton with internal API key
    if _client is None:
        _client = BackendClient()
    return _client
