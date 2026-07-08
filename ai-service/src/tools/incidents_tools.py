"""LangChain tools for querying incidents."""

from typing import Annotated

from langchain_core.tools import tool

from src.clients.backend_client import get_backend_client
from src.tools.base import format_error, format_incident
from src.utils.logger import get_logger

logger = get_logger(__name__)


@tool
async def get_incidents(
    workspace_id: Annotated[str, "The workspace ID to query incidents for"],
    status: Annotated[
        str | None,
        "Optional filter by status (OPEN, INVESTIGATING, IDENTIFIED, MONITORING, RESOLVED)"
    ] = None,
    severity: Annotated[
        str | None,
        "Optional filter by severity (SEV1, SEV2, SEV3, SEV4)"
    ] = None,
    service_id: Annotated[
        str | None,
        "Optional filter by service ID to get incidents for a specific service"
    ] = None,
) -> str:
    """
    List incidents in the workspace.

    Use this tool to get an overview of incidents. You can filter by:
    - status: OPEN, INVESTIGATING, IDENTIFIED, MONITORING, RESOLVED
    - severity: SEV1 (critical), SEV2 (high), SEV3 (medium), SEV4 (low)
    - service_id: Get incidents for a specific service
    """
    logger.info(
        "Tool: get_incidents called",
        workspace_id=workspace_id,
        status=status,
        severity=severity,
        service_id=service_id,
    )

    try:
        client = get_backend_client()
        incidents = await client.get_incidents(
            workspace_id=workspace_id,
            status=status,
            severity=severity,
            service_id=service_id,
        )

        if not incidents:
            filters = []
            if status:
                filters.append(f"status={status}")
            if severity:
                filters.append(f"severity={severity}")
            if service_id:
                filters.append(f"service={service_id}")
            filter_str = f" (filters: {', '.join(filters)})" if filters else ""
            return f"No incidents found{filter_str}."

        # Group by severity for better overview
        by_severity: dict[str, list] = {}
        for incident in incidents:
            sev = incident.get("severity", "UNKNOWN")
            if sev not in by_severity:
                by_severity[sev] = []
            by_severity[sev].append(incident)

        # Format response
        formatted = [f"Found {len(incidents)} incident(s):\n"]

        # Order by severity
        severity_order = ["SEV1", "SEV2", "SEV3", "SEV4", "UNKNOWN"]
        for sev in severity_order:
            if sev in by_severity:
                formatted.append(f"\n### {sev} Incidents ({len(by_severity[sev])})")
                for incident in by_severity[sev]:
                    formatted.append(format_incident(incident))

        return "\n".join(formatted)

    except Exception as e:
        return format_error(e)


@tool
async def get_incident_details(
    incident_id: Annotated[str, "The ID of the incident to get details for"],
    workspace_id: Annotated[str, "The workspace ID the incident belongs to"],
) -> str:
    """
    Get detailed information about a specific incident.

    Use this tool to get full details about an incident including:
    - Timeline of events
    - Affected services
    - Current status and assigned responders
    - Root cause (if identified)
    """
    logger.info(
        "Tool: get_incident_details called",
        incident_id=incident_id,
        workspace_id=workspace_id,
    )

    try:
        client = get_backend_client()
        incident = await client.get_incident(
            incident_id=incident_id,
            workspace_id=workspace_id,
        )

        if not incident:
            return f"Incident with ID '{incident_id}' not found."

        # Format detailed response
        details = f"""## Incident: {incident.get('title', 'Untitled')}

**Severity:** {incident.get('severity', 'unknown')}
**Status:** {incident.get('status', 'unknown')}

**Description:**
{incident.get('description', 'No description provided.')}

**Timeline:**
- Created: {incident.get('createdAt', 'unknown')}
- Started: {incident.get('startedAt', 'Not recorded')}
- Detected: {incident.get('detectedAt', 'Not recorded')}
- Resolved: {incident.get('resolvedAt', 'Not yet resolved')}

**Commander:** {incident.get('commander', 'Not assigned')}

**Affected Services:** {', '.join(incident.get('affectedServices', [])) or 'None specified'}

**Root Cause:** {incident.get('rootCause', 'Not yet identified')}

**Mitigation:** {incident.get('mitigation', 'Not documented')}
"""
        return details

    except Exception as e:
        return format_error(e)
