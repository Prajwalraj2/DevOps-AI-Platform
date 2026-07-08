"""LangChain tools for querying deployments."""

from typing import Annotated

from langchain_core.tools import tool

from src.clients.backend_client import get_backend_client
from src.tools.base import format_deployment, format_error
from src.utils.logger import get_logger

logger = get_logger(__name__)


@tool
async def get_deployments(
    workspace_id: Annotated[str, "The workspace ID to query deployments for"],
    status: Annotated[
        str | None,
        "Optional filter by status (PENDING, IN_PROGRESS, SUCCEEDED, FAILED, ROLLED_BACK)"
    ] = None,
    service_id: Annotated[
        str | None,
        "Optional filter by service ID to get deployments for a specific service"
    ] = None,
) -> str:
    """
    List recent deployments in the workspace.

    Use this tool to see deployment history. You can filter by:
    - status: PENDING, IN_PROGRESS, SUCCEEDED, FAILED, ROLLED_BACK
    - service_id: Get deployments for a specific service
    """
    logger.info(
        "Tool: get_deployments called",
        workspace_id=workspace_id,
        status=status,
        service_id=service_id,
    )

    try:
        client = get_backend_client()
        deployments = await client.get_deployments(
            workspace_id=workspace_id,
            status=status,
            service_id=service_id,
        )

        if not deployments:
            filters = []
            if status:
                filters.append(f"status={status}")
            if service_id:
                filters.append(f"service={service_id}")
            filter_str = f" (filters: {', '.join(filters)})" if filters else ""
            return f"No deployments found{filter_str}."

        # Group by status
        by_status: dict[str, list] = {}
        for deployment in deployments:
            dep_status = deployment.get("status", "UNKNOWN")
            if dep_status not in by_status:
                by_status[dep_status] = []
            by_status[dep_status].append(deployment)

        # Format response
        formatted = [f"Found {len(deployments)} deployment(s):\n"]

        # Order by status priority
        status_order = ["IN_PROGRESS", "PENDING", "FAILED", "ROLLED_BACK", "SUCCEEDED", "UNKNOWN"]
        for dep_status in status_order:
            if dep_status in by_status:
                formatted.append(f"\n### {dep_status} ({len(by_status[dep_status])})")
                for deployment in by_status[dep_status]:
                    formatted.append(format_deployment(deployment))

        return "\n".join(formatted)

    except Exception as e:
        return format_error(e)


@tool
async def get_deployment_details(
    deployment_id: Annotated[str, "The ID of the deployment to get details for"],
    workspace_id: Annotated[str, "The workspace ID the deployment belongs to"],
) -> str:
    """
    Get detailed information about a specific deployment.

    Use this tool to get full details about a deployment including:
    - Version and commit information
    - Timeline (started, completed)
    - Deployment strategy and environment
    - Success/failure information
    """
    logger.info(
        "Tool: get_deployment_details called",
        deployment_id=deployment_id,
        workspace_id=workspace_id,
    )

    try:
        client = get_backend_client()
        deployment = await client.get_deployment(
            deployment_id=deployment_id,
            workspace_id=workspace_id,
        )

        if not deployment:
            return f"Deployment with ID '{deployment_id}' not found."

        # Format detailed response
        details = f"""## Deployment: {deployment.get('version', 'Unknown version')}

**Status:** {deployment.get('status', 'unknown')}
**Environment:** {deployment.get('environment', 'unknown')}

**Service:** {deployment.get('serviceName', deployment.get('serviceId', 'Unknown'))}

**Timeline:**
- Started: {deployment.get('startedAt', 'Not started')}
- Completed: {deployment.get('completedAt', 'Not completed')}

**Deployment Info:**
- Strategy: {deployment.get('strategy', 'unknown')}
- Triggered By: {deployment.get('triggeredBy', 'unknown')}
- Commit: {deployment.get('commitSha', 'N/A')[:8] if deployment.get('commitSha') else 'N/A'}
- Commit Message: {deployment.get('commitMessage', 'No message')}

**Rollback Available:** {'Yes' if deployment.get('rollbackAvailable') else 'No'}
"""

        # Add failure info if failed
        if deployment.get("status") == "FAILED":
            details += f"""
**Failure Information:**
{deployment.get('failureReason', 'No failure reason recorded')}
"""

        return details

    except Exception as e:
        return format_error(e)
