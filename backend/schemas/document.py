import enum
import uuid
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, field_validator
from models.enums import DocumentType, ProcessingStatus


def _normalize_enum_str(value):
    """Normalize uppercase/mixed-case enum strings from DB rows before Pydantic enum validation."""
    if isinstance(value, str) and not isinstance(value, enum.Enum):
        return value.strip().lower()
    return value

class DocumentResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    event_id: Optional[uuid.UUID] = None
    title: str
    document_type: DocumentType
    file_url: str
    storage_path: Optional[str] = None
    mime_type: Optional[str] = None
    file_size: Optional[int] = None
    checksum: Optional[str] = None
    extracted_text: Optional[str] = None
    summary: Optional[str] = None
    metadata_json: Optional[dict] = None
    processing_status: ProcessingStatus
    error_message: Optional[str] = None
    upload_date: datetime
    created_at: datetime
    updated_at: datetime

    @field_validator("document_type", "processing_status", mode="before")
    @classmethod
    def normalize_enums(cls, v):
        return _normalize_enum_str(v)

    class Config:
        from_attributes = True

class DocumentUploadResponse(BaseModel):
    document_id: uuid.UUID
    file_url: str
    storage_path: str
    upload_date: datetime
    processing_status: ProcessingStatus

    @field_validator("processing_status", mode="before")
    @classmethod
    def normalize_enums(cls, v):
        return _normalize_enum_str(v)

    class Config:
        from_attributes = True

class DocumentOcrResponse(BaseModel):
    document_id: uuid.UUID
    processing_status: ProcessingStatus
    characters_extracted: int
    processing_time_seconds: float

    @field_validator("processing_status", mode="before")
    @classmethod
    def normalize_enums(cls, v):
        return _normalize_enum_str(v)

    class Config:
        from_attributes = True

class DocumentAnalysisResponse(BaseModel):
    document_id: uuid.UUID
    category: str
    summary: str
    metadata: dict
    processing_time_seconds: float

    class Config:
        from_attributes = True

class DocumentLinkMemoryResponse(BaseModel):
    document_id: uuid.UUID
    memory_event_id: uuid.UUID
    memory_event_title: str
    created_new_event: bool
    linked_documents: List[str]

    class Config:
        from_attributes = True

class DocumentEmbedResponse(BaseModel):
    document_id: uuid.UUID
    chunks_created: int
    embedding_dimension: int
    processing_time_seconds: float

    class Config:
        from_attributes = True
