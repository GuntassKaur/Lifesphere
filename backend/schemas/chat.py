import uuid
from typing import List, Optional, Dict, Any
from pydantic import BaseModel


class ChatQueryRequest(BaseModel):
    user_id: Optional[uuid.UUID] = None
    query: str


class SourceChunkResponse(BaseModel):
    document_id: uuid.UUID
    document_title: str
    content: str
    chunk_index: int


class ChatQueryResponse(BaseModel):
    answer: str
    sources: List[SourceChunkResponse]
    memory_events: List[uuid.UUID]
    documents: List[uuid.UUID]
    sentiment_signal: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True
