import os
import re
import uuid
import mimetypes
from urllib.parse import quote
from typing import List, Optional
from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from models.document import Document
from models.enums import DocumentType, ProcessingStatus
from schemas.document import (
    DocumentResponse,
    DocumentUploadResponse, 
    DocumentOcrResponse, 
    DocumentAnalysisResponse, 
    DocumentLinkMemoryResponse,
    DocumentEmbedResponse
)
from services.storage_service import StorageService, ALLOWED_MIME_TYPES
from services.ocr_service import OcrService
from services.gemini_service import GeminiService
from services.memory_event_service import MemoryEventService
from services.embedding_service import EmbeddingService
from services.lifegrid_twin_service import LifeGridTwinService

router = APIRouter(
    prefix="/documents",
    tags=["Documents"]
)


def _get_owned_document(document_id: uuid.UUID, current_user: User, db: Session) -> Document:
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.deleted_at == None
    ).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {document_id} not found."
        )
    if doc.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this document."
        )
    return doc


@router.get("", response_model=List[DocumentResponse], status_code=200)
def get_documents(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieves all active (non-deleted) documents for the authenticated user, ordered newest first.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access another user's documents."
        )
    try:
        documents = db.query(Document).filter(
            Document.user_id == current_user.id,
            Document.deleted_at == None
        ).order_by(Document.upload_date.desc()).all()
        for doc in documents:
            if doc.storage_path:
                try:
                    signed = StorageService.create_signed_url(doc.storage_path, user_id=current_user.id, expires_in=3600)
                    if signed:
                        doc.file_url = signed
                except Exception:
                    pass
        return documents
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch documents: {str(e)}"
        )

@router.post("/upload", response_model=DocumentUploadResponse, status_code=201)
async def upload_document(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    file: UploadFile = File(..., description="PDF, PNG, JPG, or JPEG file under 10MB"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Uploads a document (PDF or image) to Supabase Storage and records its metadata in PostgreSQL.
    
    If the file is already uploaded by the same user (evaluated by checksum), 
    the existing record is returned immediately to prevent duplicate S3 bloat.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to upload documents for another user."
        )
    target_user_id = current_user.id

    # 1. Read file bytes
    try:
        file_bytes = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to read upload stream: {str(e)}"
        )
    
    # 2. Checksum validation & Deduplication check
    checksum = StorageService.calculate_checksum(file_bytes)

    # Search for pre-existing document duplicate
    existing_doc = db.query(Document).filter(
        Document.user_id == target_user_id,
        Document.checksum == checksum,
        Document.deleted_at == None
    ).first()
    
    if existing_doc:
        fresh_url = existing_doc.file_url
        if existing_doc.storage_path:
            try:
                signed = StorageService.create_signed_url(existing_doc.storage_path, user_id=target_user_id, expires_in=3600)
                if signed:
                    fresh_url = signed
            except Exception:
                pass
        # Return matched record instantly (skips S3 upload round-trip)
        return DocumentUploadResponse(
            document_id=existing_doc.id,
            file_url=fresh_url,
            storage_path=existing_doc.storage_path,
            upload_date=existing_doc.upload_date,
            processing_status=existing_doc.processing_status
        )

    # 3. Perform file constraint validation
    try:
        StorageService.validate_file(file_bytes, file.filename, file.content_type)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

    # 4. Upload to Supabase Storage
    try:
        upload_result = StorageService.upload_document(
            file_bytes=file_bytes,
            filename=file.filename,
            content_type=file.content_type,
            user_id=target_user_id
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    # 5. Insert metadata into PostgreSQL
    try:
        db_doc = Document(
            user_id=target_user_id,
            title=file.filename,
            document_type=DocumentType.OTHER.value, # Default placeholder until AI parser runs
            file_url=upload_result["file_url"],
            storage_path=upload_result["storage_path"],
            mime_type=upload_result["mime_type"],
            file_size=upload_result["file_size"],
            checksum=upload_result["checksum"],
            processing_status=ProcessingStatus.PENDING.value
        )
        db.add(db_doc)
        db.commit()
        db.refresh(db_doc)
        
        return DocumentUploadResponse(
            document_id=db_doc.id,
            file_url=db_doc.file_url,
            storage_path=db_doc.storage_path,
            upload_date=db_doc.upload_date,
            processing_status=db_doc.processing_status
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Database transaction failed: {str(e)}"
        )


@router.post("/{document_id}/process", response_model=DocumentOcrResponse, status_code=200)
def process_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Triggers Optical Character Recognition (OCR) using PaddleOCR on the uploaded document.
    Downloads the PDF/image, converts pages, extracts text, and commits the result to the DB.
    """
    _get_owned_document(document_id, current_user, db)
    try:
        char_count, proc_time = OcrService.process_document(
            document_id,
            db,
            user_id=current_user.id
        )
        
        # Refetch document to return correct verified status
        doc = db.query(Document).filter(
            Document.id == document_id,
            Document.user_id == current_user.id
        ).first()
        
        return DocumentOcrResponse(
            document_id=document_id,
            processing_status=doc.processing_status,
            characters_extracted=char_count,
            processing_time_seconds=proc_time
        )
        
    except PermissionError as pe:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"OCR Processing failed: {str(e)}"
        )


@router.post("/{document_id}/analyze", response_model=DocumentAnalysisResponse, status_code=200)
def analyze_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Analyzes the OCR extracted text using Gemini AI to categorize the document,
    generate a summary, and extract key metadata properties.
    """
    doc = _get_owned_document(document_id, current_user, db)
    try:
        category, summary, metadata, proc_time = GeminiService.analyze_document(
            document_id,
            db,
            user_id=current_user.id
        )

        if category == DocumentType.UTILITY_BILL.value:
            try:
                db.refresh(doc)
                LifeGridTwinService.ingest_utility_bill_from_document(doc, metadata or {}, db)
            except Exception:
                db.rollback()

        return DocumentAnalysisResponse(
            document_id=document_id,
            category=category,
            summary=summary,
            metadata=metadata,
            processing_time_seconds=proc_time
        )

    except PermissionError as pe:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        err_str = str(e).upper()
        if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "QUOTA" in err_str:
            raise HTTPException(
                status_code=429,
                detail="Gemini API quota exceeded (429 RESOURCE_EXHAUSTED). Please try again later.",
            )
        raise HTTPException(
            status_code=500,
            detail=f"Gemini document analysis failed: {str(e)}"
        )


@router.post("/{document_id}/link-memory", response_model=DocumentLinkMemoryResponse, status_code=200)
def link_document_to_memory(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Analyzes document metadata to either automatically link it to an existing MemoryEvent
    (using temporal-spatial heuristics) or generate a new event container automatically.
    """
    _get_owned_document(document_id, current_user, db)
    try:
        event_id, event_title, created_new, linked_docs = MemoryEventService.link_document_to_event(
            document_id, 
            db,
            user_id=current_user.id
        )
        
        return DocumentLinkMemoryResponse(
            document_id=document_id,
            memory_event_id=event_id,
            memory_event_title=event_title,
            created_new_event=created_new,
            linked_documents=linked_docs
        )
        
    except PermissionError as pe:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Memory Event linking failed: {str(e)}"
        )


@router.post("/{document_id}/embed", response_model=DocumentEmbedResponse, status_code=200)
def embed_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Splits the document OCR text into semantic chunks and generates
    vector embeddings using the Gemini Embedding API. Stores/regenerates
    chunks inside PostgreSQL pgvector.
    """
    _get_owned_document(document_id, current_user, db)
    try:
        chunks_count, dim, proc_time = EmbeddingService.process_document(
            document_id,
            db,
            user_id=current_user.id
        )
        
        return DocumentEmbedResponse(
            document_id=document_id,
            chunks_created=chunks_count,
            embedding_dimension=dim,
            processing_time_seconds=proc_time
        )
        
    except PermissionError as pe:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Document chunking and embedding failed: {str(e)}"
        )


def _build_safe_download_filename(doc: Document) -> str:
    """Builds a header-safe attachment filename that preserves the original file extension."""
    ext = ""
    if doc.storage_path:
        _, storage_ext = os.path.splitext(doc.storage_path)
        if storage_ext and len(storage_ext) <= 10:
            ext = storage_ext.lower()
    if not ext and doc.mime_type:
        ext = ALLOWED_MIME_TYPES.get(doc.mime_type.lower().strip(), "")

    raw_title = (doc.title or "document").strip()
    safe_base = re.sub(r'[\\/:*?"<>|\r\n\t]+', "_", raw_title).strip(" ._")
    if not safe_base:
        safe_base = "document"

    if ext and not safe_base.lower().endswith(ext):
        return f"{safe_base}{ext}"
    return safe_base


@router.get("/{document_id}/download", status_code=200)
def download_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Streams the original uploaded file for a document owned by the authenticated user.
    Never exposes Supabase credentials or raw storage URLs.
    """
    doc = _get_owned_document(document_id, current_user, db)
    if not doc.storage_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Original file is not available in storage for this document.",
        )

    try:
        chunk_iter, storage_mime, content_length = StorageService.stream_document(
            doc.storage_path,
            user_id=current_user.id,
        )
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document file was not found in storage.",
        )
    except PermissionError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to download this document.",
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to retrieve document from storage.",
        )

    filename = _build_safe_download_filename(doc)
    media_type = (
        doc.mime_type
        or storage_mime
        or mimetypes.guess_type(filename)[0]
        or "application/octet-stream"
    )
    ascii_fallback = re.sub(r"[^\x20-\x7E]", "_", filename).replace('"', "_")
    utf8_encoded = quote(filename, safe="")
    headers = {
        "Content-Disposition": f'attachment; filename="{ascii_fallback}"; filename*=UTF-8\'\'{utf8_encoded}',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
    }
    if content_length and content_length.isdigit():
        headers["Content-Length"] = content_length

    return StreamingResponse(chunk_iter, media_type=media_type, headers=headers)


@router.delete("/{document_id}", status_code=200)
def delete_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Soft-deletes a document owned by the authenticated user and removes its private storage object.
    """
    from datetime import datetime, timezone
    from models.utility_record import UtilityRecord
    doc = _get_owned_document(document_id, current_user, db)
    if doc.storage_path:
        try:
            StorageService.delete_document(doc.storage_path, user_id=current_user.id)
        except Exception:
            pass
    doc.deleted_at = datetime.now(timezone.utc)
    db.query(UtilityRecord).filter(
        UtilityRecord.user_id == current_user.id,
        UtilityRecord.source_document_id == doc.id,
    ).update({"source_document_id": None}, synchronize_session=False)
    db.commit()
    return {"status": "deleted", "document_id": str(document_id)}



