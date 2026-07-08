"""Chat API endpoints."""

import json
import uuid
from typing import AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from src.agents.base import get_general_agent
from src.api.schemas.common import ChatRequest, ChatResponse
from src.config import get_settings
from src.utils.logger import get_logger

logger = get_logger(__name__)
router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post("", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    """
    Send a message to the AI assistant and get a response.

    This is the non-streaming endpoint that waits for the full response.
    """
    settings = get_settings()

    # Validate API keys are configured
    if not settings.openai_api_key and not settings.anthropic_api_key:
        raise HTTPException(
            status_code=503,
            detail="No LLM API key configured. Please set OPENAI_API_KEY or ANTHROPIC_API_KEY.",
        )

    # Generate session ID if not provided
    session_id = request.session_id or str(uuid.uuid4())

    logger.info(
        "Processing chat request",
        session_id=session_id,
        message_length=len(request.message),
    )

    try:
        # Build context from request
        context_parts = []

        # Add workspace context (required for tool calls)
        if request.workspace_id:
            context_parts.append(f"Workspace ID: {request.workspace_id}")
        
        # Add UI context
        if request.context:
            if request.context.get("service_id"):
                context_parts.append(f"Selected Service ID: {request.context['service_id']}")
            if request.context.get("incident_id"):
                context_parts.append(f"Selected Incident ID: {request.context['incident_id']}")
        
        context = "\n".join(context_parts) if context_parts else None

        # Get the agent
        agent = get_general_agent(context=context)

        # Invoke the agent with LangChain v1 API
        # create_agent returns a compiled LangGraph that takes messages
        result = await agent.ainvoke({
            "messages": [
                {"role": "user", "content": request.message}
            ]
        })

        # Extract the response from the result
        # The result contains the full message history including the AI response
        messages = result.get("messages", [])
        
        # Get the last AI message
        output = "I'm sorry, I couldn't generate a response."
        for msg in reversed(messages):
            if hasattr(msg, "content") and hasattr(msg, "type") and msg.type == "ai":
                output = msg.content
                break
            elif isinstance(msg, dict) and msg.get("role") == "assistant":
                output = msg.get("content", output)
                break

        logger.info(
            "Chat request completed",
            session_id=session_id,
        )

        return ChatResponse(
            message=output,
            session_id=session_id,
            agent_used="general_assistant",
            tool_calls=[],
            suggestions=[],
            metadata={},
        )

    except ValueError as e:
        logger.error("Configuration error", error=str(e))
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception("Error processing chat request", error=str(e))
        raise HTTPException(status_code=500, detail=f"An error occurred: {str(e)}")


@router.post("/stream")
async def chat_stream(request: ChatRequest) -> StreamingResponse:
    """
    Send a message to the AI assistant and stream the response.

    Uses Server-Sent Events (SSE) for streaming.
    """
    settings = get_settings()

    # Validate API keys are configured
    if not settings.openai_api_key and not settings.anthropic_api_key:
        raise HTTPException(
            status_code=503,
            detail="No LLM API key configured. Please set OPENAI_API_KEY or ANTHROPIC_API_KEY.",
        )

    session_id = request.session_id or str(uuid.uuid4())

    async def generate() -> AsyncGenerator[str, None]:
        """Generate SSE events from agent execution."""
        try:
            # Build context
            context_parts = []

            # Add workspace context (required for tool calls)
            if request.workspace_id:
                context_parts.append(f"Workspace ID: {request.workspace_id}")
            
            # Add UI context
            if request.context:
                if request.context.get("service_id"):
                    context_parts.append(f"Selected Service ID: {request.context['service_id']}")
                if request.context.get("incident_id"):
                    context_parts.append(f"Selected Incident ID: {request.context['incident_id']}")
            
            context = "\n".join(context_parts) if context_parts else None

            # Get the agent
            agent = get_general_agent(context=context)

            # Stream events using LangChain v1 API
            async for event in agent.astream_events(
                {"messages": [{"role": "user", "content": request.message}]},
                version="v2",
            ):
                event_type = event.get("event", "")

                if event_type == "on_chat_model_stream":
                    # Token from LLM
                    chunk = event.get("data", {}).get("chunk")
                    if chunk and hasattr(chunk, "content") and chunk.content:
                        data = {"event": "token", "data": {"content": chunk.content}}
                        yield f"data: {json.dumps(data)}\n\n"

                elif event_type == "on_tool_start":
                    # Tool execution started
                    tool_name = event.get("name", "unknown")
                    data = {"event": "tool_start", "data": {"tool": tool_name}}
                    yield f"data: {json.dumps(data)}\n\n"

                elif event_type == "on_tool_end":
                    # Tool execution completed
                    tool_name = event.get("name", "unknown")
                    data = {"event": "tool_end", "data": {"tool": tool_name}}
                    yield f"data: {json.dumps(data)}\n\n"

            # Send done event
            data = {"event": "done", "data": {"session_id": session_id}}
            yield f"data: {json.dumps(data)}\n\n"

        except Exception as e:
            logger.exception("Error in stream", error=str(e))
            data = {"event": "error", "data": {"message": str(e)}}
            yield f"data: {json.dumps(data)}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
