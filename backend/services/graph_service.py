import re
import uuid
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session
from models.document import Document
from models.memory_event import MemoryEvent
from models.photo import Photo
from models.reminder import Reminder
from schemas.graph import GraphEdge, GraphNode, GraphResponse, GraphStats
from services.storage_service import StorageService


def _map_doc_node_type(doc_type: Optional[str]) -> Tuple[str, str]:
    t = (doc_type or "other").lower()
    if t == "warranty":
        return "warranty", "Warranty"
    if t in ("invoice", "receipt", "utility_bill"):
        return "invoice", "Financial"
    return "document", "Document"


class GraphService:
    @staticmethod
    def get_user_graph(
        user_id: uuid.UUID,
        db: Session,
        limit: int = 60,
        category: Optional[str] = None,
        include_signed_urls: bool = True,
    ) -> GraphResponse:
        """
        Builds a deterministic, user-isolated Knowledge Graph from verified PostgreSQL
        entities and foreign-key / shared-location relationships.
        """
        per_table_limit = max(10, min(limit, 100))

        events = (
            db.query(MemoryEvent)
            .filter(MemoryEvent.user_id == user_id, MemoryEvent.deleted_at == None)
            .order_by(MemoryEvent.event_date.desc())
            .limit(per_table_limit)
            .all()
        )
        documents = (
            db.query(Document)
            .filter(Document.user_id == user_id, Document.deleted_at == None)
            .order_by(Document.upload_date.desc())
            .limit(per_table_limit)
            .all()
        )
        photos = (
            db.query(Photo)
            .filter(Photo.user_id == user_id, Photo.deleted_at == None)
            .order_by(Photo.created_at.desc())
            .limit(per_table_limit)
            .all()
        )
        reminders = (
            db.query(Reminder)
            .filter(Reminder.user_id == user_id, Reminder.deleted_at == None)
            .order_by(Reminder.due_date.asc())
            .limit(per_table_limit)
            .all()
        )

        nodes: List[GraphNode] = []
        node_ids = set()
        location_buckets: Dict[str, List[Tuple[str, str]]] = {}

        def _register_location(loc_text: Optional[str], node_id: str) -> None:
            if not loc_text or not loc_text.strip():
                return
            norm = loc_text.strip()
            if norm.lower() in ("personal vault", "location not tagged", "private vault"):
                return
            key = norm.lower()
            location_buckets.setdefault(key, []).append((norm, node_id))

        for ev in events:
            nid = f"memory:{ev.id}"
            loc = ", ".join([p for p in (ev.city, ev.country) if p]) or None
            nodes.append(
                GraphNode(
                    id=nid,
                    entity_id=str(ev.id),
                    type="trip",
                    title=ev.title,
                    category="Memory",
                    date=ev.event_date.strftime("%Y-%m-%d") if ev.event_date else "",
                    location=loc,
                    summary=ev.description,
                    metadata={"sentiment": ev.sentiment, "emotion": ev.emotion},
                )
            )
            node_ids.add(nid)
            _register_location(ev.city or loc, nid)

        for doc in documents:
            nid = f"doc:{doc.id}"
            raw_type = (
                doc.document_type.value
                if hasattr(doc.document_type, "value")
                else str(doc.document_type or "other")
            )
            node_type, cat_label = _map_doc_node_type(raw_type)
            meta = doc.metadata_json or {}
            nodes.append(
                GraphNode(
                    id=nid,
                    entity_id=str(doc.id),
                    type=node_type,
                    title=doc.title,
                    category=cat_label,
                    date=doc.upload_date.strftime("%Y-%m-%d") if doc.upload_date else "",
                    location=meta.get("address"),
                    summary=doc.summary,
                    metadata={
                        "document_type": raw_type,
                        "vendor": meta.get("vendor"),
                        "total_amount": meta.get("total_amount"),
                        "expiry_date": meta.get("expiry_date"),
                    },
                )
            )
            node_ids.add(nid)

        for ph in photos:
            nid = f"photo:{ph.id}"
            img_url = ph.file_url
            if include_signed_urls and ph.storage_path:
                try:
                    signed = StorageService.create_signed_url(
                        ph.storage_path, user_id=user_id, expires_in=3600
                    )
                    if signed:
                        img_url = signed
                except Exception:
                    pass
            p_date = ph.captured_date or ph.created_at
            nodes.append(
                GraphNode(
                    id=nid,
                    entity_id=str(ph.id),
                    type="photo",
                    title=ph.caption or ph.location or "Photo Capture",
                    category="Photo",
                    date=p_date.strftime("%Y-%m-%d") if p_date else "",
                    location=ph.location,
                    summary=ph.caption,
                    image_url=img_url,
                    metadata={
                        "latitude": float(ph.latitude) if ph.latitude is not None else None,
                        "longitude": float(ph.longitude) if ph.longitude is not None else None,
                    },
                )
            )
            node_ids.add(nid)
            _register_location(ph.location, nid)

        for rem in reminders:
            nid = f"reminder:{rem.id}"
            r_type = (
                rem.reminder_type.value
                if hasattr(rem.reminder_type, "value")
                else str(rem.reminder_type or "custom")
            )
            r_status = (
                rem.status.value
                if hasattr(rem.status, "value")
                else str(rem.status or "pending")
            )
            nodes.append(
                GraphNode(
                    id=nid,
                    entity_id=str(rem.id),
                    type="reminder",
                    title=rem.title,
                    category="Reminder",
                    date=rem.due_date.strftime("%Y-%m-%d") if rem.due_date else "",
                    summary=f"Type: {r_type} · Status: {r_status}",
                    metadata={"reminder_type": r_type, "status": r_status},
                )
            )
            node_ids.add(nid)

        edges: List[GraphEdge] = []
        edge_keys = set()

        def _add_edge(source: str, target: str, relation: str) -> None:
            if source not in node_ids or target not in node_ids:
                return
            ek = f"{source}->{target}:{relation}"
            if ek in edge_keys:
                return
            edge_keys.add(ek)
            edges.append(
                GraphEdge(
                    id=f"edge:{source}->{target}:{relation}",
                    source=source,
                    target=target,
                    relation=relation,
                )
            )

        for doc in documents:
            if doc.event_id:
                _add_edge(f"memory:{doc.event_id}", f"doc:{doc.id}", "LINKED_DOCUMENT")

        for ph in photos:
            if ph.event_id:
                _add_edge(f"memory:{ph.event_id}", f"photo:{ph.id}", "LINKED_PHOTO")

        for rem in reminders:
            if rem.document_id:
                _add_edge(f"doc:{rem.document_id}", f"reminder:{rem.id}", "DOCUMENT_REMINDER")

        # Location hubs only when >= 2 distinct entities share the exact same place
        for key, items in location_buckets.items():
            if len(items) < 2:
                continue
            slug = re.sub(r"[^a-z0-9]+", "-", key).strip("-") or "place"
            loc_id = f"loc:{slug}"
            display_name = items[0][0]
            if loc_id not in node_ids:
                nodes.append(
                    GraphNode(
                        id=loc_id,
                        entity_id=slug,
                        type="location",
                        title=display_name,
                        category="Location",
                        date="",
                        location=display_name,
                        summary=f"Shared location across {len(items)} vault records.",
                    )
                )
                node_ids.add(loc_id)
            for _, target_id in items:
                _add_edge(loc_id, target_id, "SHARED_LOCATION")

        if category and category.lower() != "all":
            cat_q = category.lower()
            nodes = [n for n in nodes if n.category.lower() == cat_q or n.type.lower() == cat_q]
            kept_ids = {n.id for n in nodes}
            edges = [e for e in edges if e.source in kept_ids and e.target in kept_ids]

        nodes = nodes[:limit]
        kept_ids = {n.id for n in nodes}
        edges = [e for e in edges if e.source in kept_ids and e.target in kept_ids]

        return GraphResponse(
            nodes=nodes,
            edges=edges,
            stats=GraphStats(total_nodes=len(nodes), total_edges=len(edges)),
        )
