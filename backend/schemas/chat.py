import uuid
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class ChatQueryRequest(BaseModel):
    user_id: Optional[uuid.UUID] = None
    conversation_id: Optional[uuid.UUID] = None
    query: str = Field(..., min_length=1, max_length=2000)


class SourceChunkResponse(BaseModel):
    document_id: uuid.UUID
    document_title: str
    content: str
    chunk_index: int
    navigation_target: Optional[str] = None


class ChatQueryResponse(BaseModel):
    conversation_id: uuid.UUID
    message_id: uuid.UUID
    answer: str
    sources: List[SourceChunkResponse]
    memory_events: List[uuid.UUID]
    documents: List[uuid.UUID]
    sentiment_signal: Optional[Dict[str, Any]] = None
    grounding_status: str = "GROUNDED_IN_VAULT"
    is_ai_generated: bool = True

    class Config:
        from_attributes = True


class ChatConversationCreate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=180)


class ChatMessageResponse(BaseModel):
    id: uuid.UUID
    role: str
    content: str
    sources: List[SourceChunkResponse] = Field(default_factory=list)
    memory_events: List[uuid.UUID] = Field(default_factory=list)
    documents: List[uuid.UUID] = Field(default_factory=list)
    sentiment_signal: Optional[Dict[str, Any]] = None
    grounding_status: Optional[str] = None
    is_ai_generated: bool = True
    created_at: str


class ChatConversationResponse(BaseModel):
    id: uuid.UUID
    title: str
    created_at: str
    updated_at: str
    message_count: int = 0


class ChatConversationDetailResponse(BaseModel):
    id: uuid.UUID
    title: str
    created_at: str
    updated_at: str
    messages: List[ChatMessageResponse] = Field(default_factory=list)
