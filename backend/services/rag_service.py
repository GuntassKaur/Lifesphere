import uuid
import logging
import re
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import or_
from models.document import Document
from models.document_chunk import DocumentChunk
from models.memory_event import MemoryEvent
from models.journal import JournalEntry
from services.embedding_service import EmbeddingService
from services.gemini_service import get_gemini_client
from services.sentiment_service import SentimentService
from google.genai import types
from utils.config import GEMINI_MODEL, RAG_VECTOR_DISTANCE_THRESHOLD

logger = logging.getLogger(__name__)


def _extract_keywords(query: str) -> List[str]:
    words = re.findall(r"[a-zA-Z0-9]{3,}", (query or "").lower())
    stop = {"the", "and", "for", "with", "what", "when", "where", "how", "who", "are", "was", "were", "can", "you", "my", "your", "this", "that", "from", "about", "into", "have", "has", "had"}
    return [w for w in dict.fromkeys(words) if w not in stop][:6]


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


_GREETING_EXACT = {
    "hi", "hello", "hey", "hiya", "yo", "sup",
    "good morning", "good afternoon", "good evening",
    "how are you", "who are you", "what can you do",
    "help", "thanks", "thank you",
}


def _is_conversational_greeting(query: str) -> bool:
    norm = re.sub(r"[^a-z0-9\s]", "", (query or "").lower()).strip()
    if norm in _GREETING_EXACT:
        return True
    for prefix in ("hi ", "hello ", "hey ", "thanks ", "thank you "):
        if norm.startswith(prefix) and len(norm.split()) <= 5:
            return True
    return False


def _is_quota_error(exc: Exception) -> bool:
    msg = str(exc).upper()
    return "429" in msg or "RESOURCE_EXHAUSTED" in msg or "QUOTA" in msg


class RagService:
    @staticmethod
    def query_vault(
        user_id: uuid.UUID,
        query: str,
        db: Session,
        top_k: int = 5,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """
        Grounded RAG pipeline:
        1. Sentiment analysis (non-blocking).
        2. pgvector DocumentChunk retrieval with cosine-distance threshold + SQL keyword fallback.
        3. Relevant MemoryEvent & verified Knowledge Graph relationship retrieval (no unrelated memories, no signed URLs).
        4. Gemini synthesis clearly distinguishing retrieved vault facts from AI-generated explanation.
        """
        clean_query = (query or "").strip()
        keywords = _extract_keywords(clean_query)

        # 1. Analyze emotional signal (non-blocking)
        sentiment_signal = None
        try:
            sentiment_res = SentimentService.analyze_text(clean_query)
            sentiment_signal = sentiment_res.model_dump()
        except Exception as exc:
            logger.warning("Chat sentiment analysis skipped: %s", type(exc).__name__)

        # 2. Vector retrieval with cosine-distance threshold
        matched_chunks: List[tuple] = []
        try:
            query_embedding = EmbeddingService.generate_embeddings([clean_query])[0]
            dist_expr = DocumentChunk.embedding.cosine_distance(query_embedding)
            matched_chunks = (
                db.query(DocumentChunk, Document)
                .join(Document, Document.id == DocumentChunk.document_id)
                .filter(
                    Document.user_id == user_id,
                    Document.deleted_at == None,
                    dist_expr <= RAG_VECTOR_DISTANCE_THRESHOLD,
                )
                .order_by(dist_expr)
                .limit(top_k)
                .all()
            )
        except Exception as exc:
            logger.warning("RAG vector lookup fallback triggered: %s", type(exc).__name__)
            matched_chunks = []

        # SQL keyword fallback to also catch unembedded documents when keywords exist
        sql_docs: List[Document] = []
        if keywords:
            try:
                clauses = []
                for kw in keywords:
                    pat = f"%{_escape_like(kw)}%"
                    clauses.extend([
                        Document.title.ilike(pat, escape="\\"),
                        Document.summary.ilike(pat, escape="\\"),
                        Document.extracted_text.ilike(pat, escape="\\"),
                    ])
                sql_docs = (
                    db.query(Document)
                    .filter(
                        Document.user_id == user_id,
                        Document.deleted_at == None,
                        or_(*clauses),
                    )
                    .limit(top_k)
                    .all()
                )
            except Exception as exc:
                logger.warning("RAG SQL document fallback warning: %s", type(exc).__name__)

        context_blocks: List[str] = []
        sources: List[Dict[str, Any]] = []
        seen_source_keys = set()
        document_ids = set()
        event_ids = set()

        for chunk, doc in matched_chunks:
            doc_type_str = doc.document_type.value if hasattr(doc.document_type, "value") else str(doc.document_type)
            context_blocks.append(
                f"Retrieved Vault Fact [Document: {doc.title} | Type: {doc_type_str}]:\n{chunk.content}"
            )
            src_key = (doc.id, chunk.chunk_index)
            if src_key not in seen_source_keys:
                seen_source_keys.add(src_key)
                sources.append({
                    "document_id": doc.id,
                    "document_title": doc.title,
                    "content": chunk.content,
                    "chunk_index": chunk.chunk_index,
                    "navigation_target": f"/documents?highlight={doc.id}",
                })
            document_ids.add(doc.id)
            if doc.event_id:
                event_ids.add(doc.event_id)

        for doc in sql_docs:
            if doc.id in document_ids:
                continue
            doc_type_str = doc.document_type.value if hasattr(doc.document_type, "value") else str(doc.document_type)
            snippet = doc.summary or (doc.extracted_text[:400] if doc.extracted_text else doc.title)
            context_blocks.append(
                f"Retrieved Vault Fact [Document: {doc.title} | Type: {doc_type_str}]:\n{snippet}"
            )
            src_key = (doc.id, 0)
            if src_key not in seen_source_keys:
                seen_source_keys.add(src_key)
                sources.append({
                    "document_id": doc.id,
                    "document_title": doc.title,
                    "content": snippet,
                    "chunk_index": 0,
                    "navigation_target": f"/documents?highlight={doc.id}",
                })
            document_ids.add(doc.id)
            if doc.event_id:
                event_ids.add(doc.event_id)

        # 3. Relevant MemoryEvents ONLY (linked to retrieved docs OR matching query keywords)
        relevant_memories: List[MemoryEvent] = []
        try:
            mem_filters = []
            if event_ids:
                mem_filters.append(MemoryEvent.id.in_(list(event_ids)))
            for kw in keywords:
                pat = f"%{_escape_like(kw)}%"
                mem_filters.extend([
                    MemoryEvent.title.ilike(pat, escape="\\"),
                    MemoryEvent.description.ilike(pat, escape="\\"),
                    MemoryEvent.city.ilike(pat, escape="\\"),
                    MemoryEvent.country.ilike(pat, escape="\\"),
                ])
            if mem_filters:
                relevant_memories = (
                    db.query(MemoryEvent)
                    .filter(
                        MemoryEvent.user_id == user_id,
                        MemoryEvent.deleted_at == None,
                        or_(*mem_filters),
                    )
                    .limit(6)
                    .all()
                )
        except Exception as exc:
            logger.warning("RAG relevant memory query warning: %s", type(exc).__name__)

        for event in relevant_memories:
            event_text = f"Retrieved Vault Fact [Memory Event: {event.title}]"
            if event.city or event.country:
                event_text += f" (Location: {', '.join(p for p in [event.city, event.country] if p)})"
            if event.description:
                event_text += f"\nDescription: {event.description}"
            context_blocks.append(event_text)
            event_ids.add(event.id)

        # 3c. Relevant Journal Entries (Memory Book) with clickable citations
        if keywords:
            try:
                j_filters = []
                for kw in keywords:
                    pat = f"%{_escape_like(kw)}%"
                    j_filters.extend([
                        JournalEntry.title.ilike(pat, escape="\\"),
                        JournalEntry.content.ilike(pat, escape="\\"),
                        JournalEntry.original_ocr_text.ilike(pat, escape="\\"),
                        JournalEntry.summary.ilike(pat, escape="\\"),
                    ])
                rel_journals = (
                    db.query(JournalEntry)
                    .filter(
                        JournalEntry.user_id == user_id,
                        JournalEntry.deleted_at == None,
                        or_(*j_filters),
                    )
                    .limit(4)
                    .all()
                )
                for j in rel_journals:
                    snippet = j.summary or j.content[:400]
                    context_blocks.append(
                        f"Retrieved Vault Fact [Journal Entry: {j.title} | Date: {j.entry_date.isoformat()}]:\n{j.content[:800]}"
                    )
                    src_key = (j.id, 0)
                    if src_key not in seen_source_keys:
                        seen_source_keys.add(src_key)
                        sources.append({
                            "document_id": j.id,
                            "document_title": f"Journal: {j.title}",
                            "content": snippet,
                            "chunk_index": 0,
                            "navigation_target": f"/journal?entry={j.id}",
                        })
            except Exception as exc:
                logger.warning("RAG journal query warning: %s", type(exc).__name__)

        # 3b. Verified Knowledge Graph relationships (no signed URLs fetched)
        try:
            from services.graph_service import GraphService
            graph_data = GraphService.get_user_graph(
                user_id=user_id, db=db, limit=40, include_signed_urls=False
            )
            if graph_data.edges:
                node_by_id = {n.id: n for n in graph_data.nodes}
                doc_node_ids = {f"doc:{did}" for did in document_ids}
                mem_node_ids = {f"memory:{eid}" for eid in event_ids}
                rel_lines: List[str] = []
                for edge in graph_data.edges:
                    src_n = node_by_id.get(edge.source)
                    tgt_n = node_by_id.get(edge.target)
                    if not src_n or not tgt_n:
                        continue
                    touches_retrieved = (
                        edge.source in doc_node_ids
                        or edge.target in doc_node_ids
                        or edge.source in mem_node_ids
                        or edge.target in mem_node_ids
                    )
                    touches_kw = any(
                        kw in (src_n.title or "").lower() or kw in (tgt_n.title or "").lower()
                        for kw in keywords
                    )
                    if touches_retrieved or touches_kw:
                        rel_lines.append(f"- {src_n.title} --[{edge.relation}]--> {tgt_n.title}")
                        if src_n.type == "trip":
                            try:
                                event_ids.add(uuid.UUID(src_n.entity_id))
                            except Exception:
                                pass
                        if tgt_n.type == "trip":
                            try:
                                event_ids.add(uuid.UUID(tgt_n.entity_id))
                            except Exception:
                                pass
                if rel_lines:
                    context_blocks.append(
                        "Retrieved Verified Knowledge Graph Relationships:\n" + "\n".join(rel_lines[:12])
                    )
        except Exception as ge:
            logger.warning("Graph RAG context enrichment warning: %s", type(ge).__name__)

        # 3c. Deterministic LifeGrid Twin context when query explicitly asks about energy/twin
        q_lower = clean_query.lower()
        energy_keywords = ("electricity", "energy", "air condition", "kwh", "tariff", "twin", "watt", "appliance")
        is_energy = any(kw in q_lower for kw in energy_keywords) or bool(re.search(r"\bac\b", q_lower))
        twin_fallback_summary = None
        if is_energy:
            try:
                from services.lifegrid_twin_service import LifeGridTwinService
                from schemas.lifegrid import WhatIfSimulationRequest
                ac_delta = 2.0 if ("two" in q_lower or "+2" in q_lower or "2 hour" in q_lower) and ("ac" in q_lower or "air" in q_lower) else 0.0
                sim_res = LifeGridTwinService.run_what_if_simulation(
                    WhatIfSimulationRequest(preset_key="user_household", ac_daily_hours_delta=ac_delta),
                    user_id=user_id,
                    db=db,
                )
                twin_block = (
                    f"Retrieved Deterministic Twin Calculation ({sim_res.model_version}):\n"
                    f"- Baseline: {sim_res.baseline.total_monthly_kwh} kWh/mo (₹{sim_res.baseline.total_monthly_cost_inr}/mo)\n"
                    f"- Modified: {sim_res.modified.total_monthly_kwh} kWh/mo (₹{sim_res.modified.total_monthly_cost_inr}/mo)\n"
                    f"- Recommended: {sim_res.recommended.total_monthly_kwh} kWh/mo (₹{sim_res.recommended.total_monthly_cost_inr}/mo)"
                )
                context_blocks.append(twin_block)
                twin_fallback_summary = twin_block
            except Exception as te:
                logger.warning("Twin RAG context enrichment warning: %s", type(te).__name__)

        # No matching vault data -> handle greetings naturally; never fabricate citations
        if not context_blocks:
            if _is_conversational_greeting(clean_query):
                greeting_answer = None
                quota_hit = False
                try:
                    g_client = get_gemini_client()
                except Exception:
                    g_client = None
                if g_client:
                    for model_name in list(dict.fromkeys([GEMINI_MODEL, "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"])):
                        try:
                            resp = g_client.models.generate_content(
                                model=model_name,
                                contents=f"User message: {clean_query}",
                                config=types.GenerateContentConfig(
                                    system_instruction=(
                                        "You are Orbit, the LifeSphere Personal OS Assistant. "
                                        "Reply briefly and helpfully to this greeting without inventing any documents, numbers, or memories."
                                    ),
                                    temperature=0.3,
                                ),
                            )
                            if resp and resp.text:
                                greeting_answer = resp.text
                                break
                        except Exception as exc:
                            if _is_quota_error(exc):
                                quota_hit = True
                            logger.warning("Gemini greeting model '%s' failed: %s", model_name, type(exc).__name__)
                if greeting_answer:
                    return {
                        "answer": greeting_answer,
                        "sources": [],
                        "memory_events": [],
                        "documents": [],
                        "sentiment_signal": sentiment_signal,
                        "grounding_status": "CONVERSATIONAL",
                        "is_ai_generated": True,
                    }
                fallback_greeting = (
                    "Hello! I'm Orbit, your LifeSphere assistant. "
                    "Ask me about your uploaded documents, memories, knowledge graph, or Household Digital Twin."
                )
                if quota_hit:
                    fallback_greeting += " (Note: Gemini AI generation is currently rate-limited by API quota, though vault search and deterministic Twin simulations remain active.)"
                return {
                    "answer": fallback_greeting,
                    "sources": [],
                    "memory_events": [],
                    "documents": [],
                    "sentiment_signal": sentiment_signal,
                    "grounding_status": "AI_QUOTA_EXHAUSTED" if quota_hit else "CONVERSATIONAL",
                    "is_ai_generated": False,
                }

            return {
                "answer": (
                    "No matching documents, memories, or knowledge graph records were found in your vault for that query. "
                    "Upload a relevant document or add a memory event to ground Orbit AI responses."
                ),
                "sources": [],
                "memory_events": [],
                "documents": [],
                "sentiment_signal": sentiment_signal,
                "grounding_status": "NO_MATCHING_VAULT_DATA",
                "is_ai_generated": False,
            }

        client = None
        try:
            client = get_gemini_client()
        except Exception:
            client = None

        if not client:
            titles = ", ".join(dict.fromkeys(s["document_title"] for s in sources[:3]))
            fallback_msg = twin_fallback_summary or (
                f"Retrieved Vault Facts from: {titles}. "
                if titles
                else "Retrieved relevant vault context. "
            ) + "AI explanation is currently unavailable (Gemini API key not configured)."
            return {
                "answer": fallback_msg,
                "sources": sources,
                "memory_events": list(event_ids),
                "documents": list(document_ids),
                "sentiment_signal": sentiment_signal,
                "grounding_status": "AI_UNAVAILABLE",
                "is_ai_generated": False,
            }

        history_text = ""
        if history:
            recent = history[-6:]
            history_lines = [f"{h['role'].upper()}: {h['content'][:400]}" for h in recent if h.get("content")]
            if history_lines:
                history_text = "Recent Conversation History:\n" + "\n".join(history_lines) + "\n\n"

        merged_context = "\n\n---\n\n".join(context_blocks)[:12000]
        system_instruction = (
            "You are Orbit, the Personal OS Assistant for LifeSphere.\n"
            "STRICT RULES:\n"
            "1. Clearly distinguish **Retrieved Vault Facts** from your **AI-Generated Explanation**.\n"
            "2. Base factual claims ONLY on the provided context blocks. Never invent numbers, dates, or document titles.\n"
            "3. Do NOT provide medical or psychiatric diagnoses.\n"
            "4. Keep your answer concise and cite document or memory titles inline."
        )
        prompt = (
            f"{history_text}"
            f"Context blocks:\n{merged_context}\n\n"
            f"User Question: {clean_query}\n"
            f"Grounded Response:"
        )

        answer = None
        quota_exhausted = False
        candidate_models = list(dict.fromkeys([GEMINI_MODEL, "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"]))
        for model_name in candidate_models:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.1,
                    ),
                )
                if response and response.text:
                    answer = response.text
                    break
            except Exception as exc:
                if _is_quota_error(exc):
                    quota_exhausted = True
                logger.warning("Gemini model '%s' failed: %s", model_name, type(exc).__name__)

        if not answer:
            titles = ", ".join(dict.fromkeys(s["document_title"] for s in sources[:3]))
            base_facts = twin_fallback_summary or (
                f"Retrieved Vault Facts ({titles or 'Vault Records'})."
            )
            if quota_exhausted:
                fallback_msg = (
                    f"{base_facts}\n\n"
                    "Note: Gemini AI synthesis is temporarily paused because the API quota is exhausted (429 RESOURCE_EXHAUSTED). "
                    "Your retrieved vault facts and citations remain accurate."
                )
                status_label = "AI_QUOTA_EXHAUSTED"
            else:
                fallback_msg = f"{base_facts}\n\nAI explanation is temporarily unavailable."
                status_label = "AI_UNAVAILABLE"
            return {
                "answer": fallback_msg,
                "sources": sources,
                "memory_events": list(event_ids),
                "documents": list(document_ids),
                "sentiment_signal": sentiment_signal,
                "grounding_status": status_label,
                "is_ai_generated": False,
            }

        return {
            "answer": answer,
            "sources": sources,
            "memory_events": list(event_ids),
            "documents": list(document_ids),
            "sentiment_signal": sentiment_signal,
            "grounding_status": "GROUNDED_IN_VAULT",
            "is_ai_generated": True,
        }
