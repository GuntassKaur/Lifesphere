import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone
from threading import Lock
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from utils.database import get_db
from utils.deps import get_current_user
from utils.config import CHAT_RATE_LIMIT_PER_MINUTE
from models.user import User
from models.chat import ChatConversation, ChatMessage
from schemas.chat import (
    ChatConversationCreate,
    ChatConversationDetailResponse,
    ChatConversationResponse,
    ChatMessageResponse,
    ChatQueryRequest,
    ChatQueryResponse,
    SourceChunkResponse,
)
from services.rag_service import RagService

router = APIRouter(
    prefix="/chat",
    tags=["Chat / RAG"],
)

_rate_lock = Lock()
_user_request_timestamps: dict[uuid.UUID, deque[float]] = defaultdict(deque)


def _enforce_chat_rate_limit(user_id: uuid.UUID) -> None:
    now = time.monotonic()
    window = 60.0
    limit = max(1, CHAT_RATE_LIMIT_PER_MINUTE)
    with _rate_lock:
        q = _user_request_timestamps[user_id]
        while q and (now - q[0]) > window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded for Orbit AI chat. Please wait a moment before retrying.",
                headers={"Retry-After": "60"},
            )
        q.append(now)


def _serialize_message(m: ChatMessage) -> ChatMessageResponse:
    raw_sources = m.sources_json or []
    sources = []
    for s in raw_sources:
        try:
            sources.append(
                SourceChunkResponse(
                    document_id=uuid.UUID(str(s["document_id"])),
                    document_title=str(s["document_title"]),
                    content=str(s["content"]),
                    chunk_index=int(s.get("chunk_index", 0)),
                    navigation_target=s.get("navigation_target"),
                )
            )
        except Exception:
            continue
    return ChatMessageResponse(
        id=m.id,
        role=m.role,
        content=m.content,
        sources=sources,
        memory_events=[uuid.UUID(str(x)) for x in (m.memory_event_ids_json or [])],
        documents=[uuid.UUID(str(x)) for x in (m.document_ids_json or [])],
        sentiment_signal=m.sentiment_signal_json,
        grounding_status=m.grounding_status,
        is_ai_generated=bool(m.is_ai_generated),
        created_at=m.created_at.isoformat(),
    )


@router.get("/conversations", response_model=List[ChatConversationResponse], status_code=status.HTTP_200_OK)
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lists active Orbit conversations owned by the authenticated user."""
    convs = (
        db.query(ChatConversation)
        .filter(ChatConversation.user_id == current_user.id, ChatConversation.deleted_at == None)
        .order_by(ChatConversation.updated_at.desc())
        .all()
    )
    return [
        ChatConversationResponse(
            id=c.id,
            title=c.title,
            created_at=c.created_at.isoformat(),
            updated_at=c.updated_at.isoformat(),
            message_count=len(c.messages),
        )
        for c in convs
    ]


@router.post("/conversations", response_model=ChatConversationResponse, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ChatConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Creates a new persisted Orbit conversation for the authenticated user."""
    conv = ChatConversation(
        user_id=current_user.id,
        title=(payload.title or "Orbit Conversation").strip()[:180],
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ChatConversationResponse(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at.isoformat(),
        updated_at=conv.updated_at.isoformat(),
        message_count=0,
    )


@router.get("/conversations/{conversation_id}", response_model=ChatConversationDetailResponse, status_code=status.HTTP_200_OK)
def get_conversation_detail(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Fetches a conversation and its persisted messages (strict owner check)."""
    conv = (
        db.query(ChatConversation)
        .filter(ChatConversation.id == conversation_id, ChatConversation.deleted_at == None)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    if conv.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this conversation.")

    return ChatConversationDetailResponse(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at.isoformat(),
        updated_at=conv.updated_at.isoformat(),
        messages=[_serialize_message(m) for m in conv.messages],
    )


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_200_OK)
def delete_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Soft-deletes a conversation owned by the authenticated user."""
    conv = (
        db.query(ChatConversation)
        .filter(ChatConversation.id == conversation_id, ChatConversation.deleted_at == None)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    if conv.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this conversation.")

    conv.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"deleted": True, "id": str(conversation_id)}


@router.post("/query", response_model=ChatQueryResponse, status_code=status.HTTP_200_OK)
def query_rag(
    payload: ChatQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Query the document vault and knowledge graph using grounded RAG,
    persisting the turn in ChatConversation/ChatMessage.
    """
    if payload.user_id is not None and payload.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to query another user's vault.",
        )

    clean_query = (payload.query or "").strip()
    if not clean_query:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chat query text cannot be empty.",
        )

    _enforce_chat_rate_limit(current_user.id)

    # Resolve or create conversation
    conv = None
    if payload.conversation_id is not None:
        conv = (
            db.query(ChatConversation)
            .filter(ChatConversation.id == payload.conversation_id, ChatConversation.deleted_at == None)
            .first()
        )
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to post to this conversation.")
    else:
        conv = ChatConversation(
            user_id=current_user.id,
            title=clean_query[:60] + ("…" if len(clean_query) > 60 else ""),
        )
        db.add(conv)
        db.flush()

    history = [{"role": m.role, "content": m.content} for m in conv.messages[-6:]]

    user_msg = ChatMessage(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="user",
        content=clean_query,
        is_ai_generated=False,
    )
    db.add(user_msg)
    db.flush()

    try:
        results = RagService.query_vault(
            user_id=current_user.id,
            query=clean_query,
            db=db,
            history=history,
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Orbit AI could not process your request right now.",
        )

    serialized_sources = [
        {
            "document_id": str(s["document_id"]),
            "document_title": s["document_title"],
            "content": s["content"],
            "chunk_index": int(s.get("chunk_index", 0)),
            "navigation_target": s.get("navigation_target"),
        }
        for s in results.get("sources", [])
    ]

    orbit_msg = ChatMessage(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="orbit",
        content=results["answer"],
        sources_json=serialized_sources,
        memory_event_ids_json=[str(x) for x in results.get("memory_events", [])],
        document_ids_json=[str(x) for x in results.get("documents", [])],
        sentiment_signal_json=results.get("sentiment_signal"),
        grounding_status=results.get("grounding_status", "GROUNDED_IN_VAULT"),
        is_ai_generated=bool(results.get("is_ai_generated", True)),
    )
    db.add(orbit_msg)
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(orbit_msg)

    return ChatQueryResponse(
        conversation_id=conv.id,
        message_id=orbit_msg.id,
        answer=results["answer"],
        sources=results["sources"],
        memory_events=results["memory_events"],
        documents=results["documents"],
        sentiment_signal=results.get("sentiment_signal"),
        grounding_status=results.get("grounding_status", "GROUNDED_IN_VAULT"),
        is_ai_generated=bool(results.get("is_ai_generated", True)),
    )
