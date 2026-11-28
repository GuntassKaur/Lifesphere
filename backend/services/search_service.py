import uuid
import logging
from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import or_
from models.document import Document
from models.document_chunk import DocumentChunk
from models.memory_event import MemoryEvent
from models.photo import Photo
from models.reminder import Reminder
from models.subscription import Subscription
from models.utility_record import UtilityRecord
from models.journal import JournalEntry
from services.embedding_service import EmbeddingService
from services.storage_service import StorageService
from utils.config import SEARCH_VECTOR_DISTANCE_THRESHOLD
from schemas.search import SearchResponse, SearchResultItem

logger = logging.getLogger(__name__)


def _escape_like(term: str) -> str:
    """Escape SQL LIKE/ILIKE wildcard characters so user input matches literally."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _score_text_match(clean_query_lower: str, primary: Optional[str], secondary: Optional[str] = None) -> float:
    """Compute a deterministic relevance score for relational text matches."""
    p = (primary or "").lower()
    if p == clean_query_lower:
        return 0.96
    if p.startswith(clean_query_lower):
        return 0.91
    if clean_query_lower in p:
        return 0.85
    s = (secondary or "").lower()
    if clean_query_lower in s:
        return 0.76
    return 0.72


def _resolve_signed_url(storage_path: Optional[str], fallback_url: Optional[str], user_id: uuid.UUID) -> Optional[str]:
    """Refresh signed URL for private storage objects owned by the authenticated user."""
    if not storage_path:
        return fallback_url
    try:
        signed = StorageService.create_signed_url(storage_path, user_id=user_id, expires_in=3600)
        return signed or fallback_url
    except Exception as exc:
        logger.warning("Failed to refresh signed URL for search result: %s", type(exc).__name__)
        return fallback_url


class SearchService:
    @staticmethod
    def hybrid_search(
        user_id: uuid.UUID,
        query: str,
        db: Session,
        limit: int = 10,
        distance_threshold: Optional[float] = None,
    ) -> SearchResponse:
        """
        Executes a user-scoped hybrid search across Documents, Photos, Memory Events,
        Reminders, Subscriptions, and Utility Records:
        1. Queries relational text matching with escaped wildcards.
        2. Executes pgvector similarity search on DocumentChunk with cosine-distance filtering.
        3. Refreshes signed URLs for private storage objects and returns ranked results.
        """
        clean_query = (query or "").strip()
        if not clean_query:
            return SearchResponse(query="", results=[], total_results=0)

        threshold = SEARCH_VECTOR_DISTANCE_THRESHOLD if distance_threshold is None else distance_threshold
        pattern = f"%{_escape_like(clean_query)}%"
        q_lower = clean_query.lower()

        results: List[SearchResultItem] = []
        seen_keys: Dict[tuple, SearchResultItem] = {}

        def _add_result(item: SearchResultItem) -> None:
            key = (item.type, item.id)
            if key not in seen_keys:
                seen_keys[key] = item
                results.append(item)

        # 1. Relational Database Search (strictly user-scoped and non-deleted)
        try:
            # Documents
            docs = (
                db.query(Document)
                .filter(
                    Document.user_id == user_id,
                    Document.deleted_at == None,
                    or_(
                        Document.title.ilike(pattern, escape="\\"),
                        Document.summary.ilike(pattern, escape="\\"),
                        Document.extracted_text.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for d in docs:
                snippet = d.summary or (d.extracted_text[:160] if d.extracted_text else None)
                meta: Dict[str, Any] = {}
                if d.document_type:
                    meta["document_type"] = d.document_type
                if d.upload_date:
                    meta["upload_date"] = d.upload_date.isoformat()
                _add_result(
                    SearchResultItem(
                        id=d.id,
                        type="document",
                        title=d.title,
                        snippet=snippet,
                        score=_score_text_match(q_lower, d.title, d.summary or d.extracted_text),
                        file_url=_resolve_signed_url(d.storage_path, d.file_url, user_id),
                        navigation_target=f"/documents?highlight={d.id}",
                        metadata=meta or None,
                    )
                )
        except Exception as exc:
            logger.warning("Relational document search error: %s", type(exc).__name__)

        try:
            # Memory Events
            events = (
                db.query(MemoryEvent)
                .filter(
                    MemoryEvent.user_id == user_id,
                    MemoryEvent.deleted_at == None,
                    or_(
                        MemoryEvent.title.ilike(pattern, escape="\\"),
                        MemoryEvent.description.ilike(pattern, escape="\\"),
                        MemoryEvent.city.ilike(pattern, escape="\\"),
                        MemoryEvent.country.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for e in events:
                loc = ", ".join(part for part in [e.city, e.country] if part)
                _add_result(
                    SearchResultItem(
                        id=e.id,
                        type="memory_event",
                        title=e.title,
                        snippet=e.description or (loc if loc else None),
                        score=_score_text_match(q_lower, e.title, f"{e.description or ''} {loc}"),
                        navigation_target=f"/timeline?highlight={e.id}",
                        metadata={"city": e.city, "country": e.country},
                    )
                )
        except Exception as exc:
            logger.warning("Relational memory event search error: %s", type(exc).__name__)

        try:
            # Photos
            photos = (
                db.query(Photo)
                .filter(
                    Photo.user_id == user_id,
                    Photo.deleted_at == None,
                    or_(
                        Photo.location.ilike(pattern, escape="\\"),
                        Photo.caption.ilike(pattern, escape="\\"),
                        Photo.storage_path.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for p in photos:
                _add_result(
                    SearchResultItem(
                        id=p.id,
                        type="photo",
                        title=f"Photo in {p.location or 'Vault'}",
                        snippet=p.caption,
                        score=_score_text_match(q_lower, p.caption, p.location),
                        file_url=_resolve_signed_url(p.storage_path, p.file_url, user_id),
                        navigation_target=f"/photos?highlight={p.id}",
                        metadata={"location": p.location, "caption": p.caption},
                    )
                )
        except Exception as exc:
            logger.warning("Relational photo search error: %s", type(exc).__name__)

        try:
            # Reminders
            reminders = (
                db.query(Reminder)
                .filter(
                    Reminder.user_id == user_id,
                    Reminder.deleted_at == None,
                    or_(
                        Reminder.title.ilike(pattern, escape="\\"),
                        Reminder.notes.ilike(pattern, escape="\\"),
                        Reminder.description.ilike(pattern, escape="\\"),
                        Reminder.reminder_type.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for r in reminders:
                due_str = r.due_date.strftime("%Y-%m-%d") if r.due_date else ""
                snippet = r.notes or r.description or f"{r.reminder_type} • Due {due_str} ({r.status})"
                _add_result(
                    SearchResultItem(
                        id=r.id,
                        type="reminder",
                        title=r.title,
                        snippet=snippet,
                        score=_score_text_match(q_lower, r.title, f"{r.notes or ''} {r.description or ''}"),
                        navigation_target=f"/upcoming?highlight={r.id}",
                        metadata={"status": r.status, "due_date": due_str, "reminder_type": r.reminder_type},
                    )
                )
        except Exception as exc:
            logger.warning("Relational reminder search error: %s", type(exc).__name__)

        try:
            # Subscriptions
            subs = (
                db.query(Subscription)
                .filter(
                    Subscription.user_id == user_id,
                    Subscription.deleted_at == None,
                    or_(
                        Subscription.name.ilike(pattern, escape="\\"),
                        Subscription.category.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for s in subs:
                _add_result(
                    SearchResultItem(
                        id=s.id,
                        type="subscription",
                        title=s.name,
                        snippet=f"{s.category} • ₹{s.monthly_amount}/{s.billing_cycle} ({s.status})",
                        score=_score_text_match(q_lower, s.name, s.category),
                        navigation_target=f"/subscriptions?highlight={s.id}",
                        metadata={"category": s.category, "status": s.status, "billing_cycle": s.billing_cycle},
                    )
                )
        except Exception as exc:
            logger.warning("Relational subscription search error: %s", type(exc).__name__)

        try:
            # Utility Records
            utilities = (
                db.query(UtilityRecord)
                .filter(
                    UtilityRecord.user_id == user_id,
                    UtilityRecord.deleted_at == None,
                    or_(
                        UtilityRecord.utility_type.ilike(pattern, escape="\\"),
                        UtilityRecord.provider.ilike(pattern, escape="\\"),
                        UtilityRecord.notes.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for u in utilities:
                bill_str = u.bill_date.strftime("%Y-%m-%d") if u.bill_date else ""
                provider_label = u.provider or u.utility_type.title()
                title = f"{provider_label} ({u.utility_type.title()} • {bill_str})"
                snippet = u.notes or f"₹{u.amount} • {u.units} units"
                _add_result(
                    SearchResultItem(
                        id=u.id,
                        type="utility_record",
                        title=title,
                        snippet=snippet,
                        score=_score_text_match(q_lower, provider_label, f"{u.utility_type} {u.notes or ''}"),
                        navigation_target=f"/analytics?highlight={u.id}",
                        metadata={"utility_type": u.utility_type, "bill_date": bill_str},
                    )
                )
        except Exception as exc:
            logger.warning("Relational utility search error: %s", type(exc).__name__)

        try:
            # Journal Entries (Memory Book)
            journals = (
                db.query(JournalEntry)
                .filter(
                    JournalEntry.user_id == user_id,
                    JournalEntry.deleted_at == None,
                    or_(
                        JournalEntry.title.ilike(pattern, escape="\\"),
                        JournalEntry.content.ilike(pattern, escape="\\"),
                        JournalEntry.original_ocr_text.ilike(pattern, escape="\\"),
                        JournalEntry.summary.ilike(pattern, escape="\\"),
                        JournalEntry.chapter.ilike(pattern, escape="\\"),
                    ),
                )
                .limit(limit)
                .all()
            )
            for j in journals:
                _add_result(
                    SearchResultItem(
                        id=j.id,
                        type="journal",
                        title=j.title,
                        snippet=(j.summary or j.content)[:180],
                        score=_score_text_match(q_lower, j.title, f"{j.summary or ''} {j.content[:400]}"),
                        navigation_target=f"/journal?entry={j.id}",
                        metadata={"entry_date": j.entry_date.isoformat(), "chapter": j.chapter},
                    )
                )
        except Exception as exc:
            logger.warning("Relational journal search error: %s", type(exc).__name__)

        # 2. Vector Similarity Search (pgvector on DocumentChunk with distance threshold; no LLM generation)
        try:
            query_embedding = EmbeddingService.generate_embeddings([clean_query])[0]
            distance_expr = DocumentChunk.embedding.cosine_distance(query_embedding)
            vector_matches = (
                db.query(DocumentChunk, Document, distance_expr.label("distance"))
                .join(Document, Document.id == DocumentChunk.document_id)
                .filter(
                    Document.user_id == user_id,
                    Document.deleted_at == None,
                    distance_expr <= threshold,
                )
                .order_by(distance_expr)
                .limit(5)
                .all()
            )

            for chunk, doc, distance in vector_matches:
                dist_val = float(distance) if distance is not None else threshold
                vec_score = round(max(0.50, min(0.94, 1.0 - dist_val)), 4)
                existing = seen_keys.get(("document", doc.id))
                if existing:
                    existing.score = round(min(0.99, max(existing.score, vec_score + 0.05)), 4)
                    if not existing.snippet:
                        existing.snippet = chunk.content[:160]
                else:
                    _add_result(
                        SearchResultItem(
                            id=doc.id,
                            type="document",
                            title=doc.title,
                            snippet=chunk.content[:160] if chunk.content else doc.summary,
                            score=vec_score,
                            file_url=_resolve_signed_url(doc.storage_path, doc.file_url, user_id),
                            navigation_target=f"/documents?highlight={doc.id}",
                            metadata={"chunk_index": chunk.chunk_index, "document_type": doc.document_type},
                        )
                    )
        except Exception as exc:
            logger.warning("Vector search fallback triggered: %s", type(exc).__name__)

        # Sort combined results by score descending and cap to limit
        results.sort(key=lambda x: x.score, reverse=True)
        results = results[:limit]

        return SearchResponse(
            query=clean_query,
            results=results,
            total_results=len(results),
        )
