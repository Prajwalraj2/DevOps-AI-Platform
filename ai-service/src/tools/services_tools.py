"""LangChain tools for querying services."""

from typing import Annotated

from langchain_core.tools import tool

from src.clients.backend_client import get_backend_client
from src.tools.base import format_error, format_service
from src.utils.logger import get_logger

logger = get_logger(__name__)


@tool
async def get_services(
    workspace_id: Annotated[str, "The workspace ID to query services for"],
    status: Annotated[str | None, "Optional filter by status (ACTIVE, INACTIVE, DEGRADED)"] = None,
    tier: Annotated[str | None, "Optional filter by tier (TIER1, TIER2, TIER3)"] = None,
) -> str:
    """
    List all services in the workspace.

    Use this tool to get an overview of all services, their status, and basic information.
    You can filter by status or tier to narrow down results.
    """
    logger.info("Tool: get_services called", workspace_id=workspace_id, status=status, tier=tier)

    try:
        client = get_backend_client()
        services = await client.get_services(
            workspace_id=workspace_id,
            status=status,
            tier=tier,
        )

        if not services:
            return "No services found in this workspace."

        # Format response
        formatted = [f"Found {len(services)} service(s):\n"]
        for service in services:
            formatted.append(format_service(service))

        return "\n".join(formatted)

    except Exception as e:
        return format_error(e)


@tool
async def get_service_details(
    service_id: Annotated[str, "The ID of the service to get details for"],
    workspace_id: Annotated[str, "The workspace ID the service belongs to"],
) -> str:
    """
    Get detailed information about a specific service.

    Use this tool when you need full details about a particular service,
    including its configuration, dependencies, and current state.
    """
    logger.info("Tool: get_service_details called", service_id=service_id, workspace_id=workspace_id)

    try:
        client = get_backend_client()
        service = await client.get_service(
            service_id=service_id,
            workspace_id=workspace_id,
        )

        if not service:
            return f"Service with ID '{service_id}' not found."

        # Format detailed response
        details = f"""## Service: {service.get('name', 'Unknown')}

**Basic Information:**
- ID: {service.get('id')}
- Status: {service.get('status', 'unknown')}
- Tier: {service.get('tier', 'unknown')}
- Description: {service.get('description', 'No description')}

**Repository:** {service.get('repositoryUrl', 'Not configured')}

**Owner:** {service.get('owner', 'Not assigned')}

**Tags:** {', '.join(service.get('tags', [])) or 'None'}

**Created:** {service.get('createdAt', 'unknown')}
**Last Updated:** {service.get('updatedAt', 'unknown')}
"""
        return details

    except Exception as e:
        return format_error(e)
