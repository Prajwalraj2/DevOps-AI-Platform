"""Common API schemas."""

from typing import Any, Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class HealthResponse(BaseModel):
    """Health check response."""

    status: str = "healthy"
    version: str = "0.1.0"
    environment: str = "development"


class ErrorDetail(BaseModel):
    """Error detail for API responses."""

    code: str
    message: str
    field: str | None = None


class APIResponse(BaseModel, Generic[T]):
    """Standard API response wrapper."""

    success: bool = True
    data: T | None = None
    message: str | None = None
    errors: list[ErrorDetail] | None = None
    request_id: str | None = None


class PaginatedResponse(BaseModel, Generic[T]):
    """Paginated response wrapper."""

    items: list[T]
    total: int
    page: int = 1
    page_size: int = 20
    has_more: bool = False


class ChatMessage(BaseModel):
    """A single chat message."""

    role: str = Field(..., description="Message role: user, assistant, system, or tool")
    content: str = Field(..., description="Message content")
    name: str | None = Field(None, description="Optional name for the message sender")
    tool_call_id: str | None = Field(None, description="Tool call ID for tool messages")
    tool_calls: list[dict[str, Any]] | None = Field(None, description="Tool calls made by assistant")


class ChatRequest(BaseModel):
    """Chat request payload."""

    message: str = Field(..., description="User message", min_length=1, max_length=10000)
    session_id: str | None = Field(None, description="Session ID for conversation continuity")
    workspace_id: str | None = Field(
        None, description="Workspace ID for querying backend data"
    )
    context: dict[str, Any] | None = Field(
        None, description="UI context (selected service, incident, etc.)"
    )
    stream: bool = Field(False, description="Whether to stream the response")


class ChatResponse(BaseModel):
    """Chat response payload."""

    message: str = Field(..., description="Assistant response")
    session_id: str = Field(..., description="Session ID for the conversation")
    agent_used: str = Field(..., description="Name of the agent that handled the request")
    tool_calls: list[dict[str, Any]] = Field(
        default_factory=list, description="Tools called during execution"
    )
    suggestions: list[dict[str, Any]] = Field(
        default_factory=list, description="Suggested follow-up actions"
    )
    metadata: dict[str, Any] = Field(default_factory=dict, description="Additional metadata")


class StreamEvent(BaseModel):
    """Server-Sent Event for streaming responses."""

    event: str = Field(..., description="Event type: token, tool_start, tool_end, done, error")
    data: dict[str, Any] = Field(..., description="Event data")
