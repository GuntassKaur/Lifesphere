import uuid
import logging
from typing import List, Tuple, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import text
from models.document import Document
from models.document_chunk import DocumentChunk
from models.memory_event import MemoryEvent
from services.embedding_service import EmbeddingService
from services.gemini_service import get_gemini_client
from services.sentiment_service import SentimentService
from google.genai import types
from utils.config import GEMINI_MODEL

logger = logging.getLogger(__name__)


class RagService:
    @staticmethod
    def query_vault(
        user_id: uuid.UUID,
        query: str,
        db: Session,
        top_k: int = 5
    ) -> Dict[str, Any]:
        """
        Runs the RAG pipeline with emotional sentiment awareness:
        1. Analyzes query sentiment via SentimentService.
        2. Embeds the user query and searches pgvector document chunks.
        3. Structures context block and invokes Gemini for grounded, empathetic response.
        """
        # 1. Analyze emotional signal of the user's message
        sentiment_signal = None
        try:
            sentiment_res = SentimentService.analyze_text(query)
            sentiment_signal = sentiment_res.model_dump()
        except Exception as e:
            logger.warning(f"Failed to analyze chat query sentiment: {e}")

        # 2. Search pgvector document chunks and memory events
        results = []
        try:
            query_embedding = EmbeddingService.generate_embeddings([query])[0]
            results = db.query(DocumentChunk, Document).\
                join(Document, Document.id == DocumentChunk.document_id).\
                filter(
                    Document.user_id == user_id,
                    Document.deleted_at == None
                ).\
                order_by(DocumentChunk.embedding.cosine_distance(query_embedding)).\
                limit(top_k).\
                all()
        except Exception as e:
            logger.warning(f"pgvector / embedding query lookup warning: {e}")
            results = []

        memory_events = []
        try:
            memory_events = db.query(MemoryEvent).filter(
                MemoryEvent.user_id == user_id
            ).limit(10).all()
        except Exception as e:
            logger.warning(f"Memory events query warning: {e}")
            memory_events = []

        client = None
        try:
            client = get_gemini_client()
        except Exception:
            client = None

        # 3. Aggregate contexts and source lists
        context_blocks = []
        sources = []
        document_ids = set()
        event_ids = set()

        for chunk, doc in results:
            doc_type_str = doc.document_type.value if hasattr(doc.document_type, "value") else str(doc.document_type)
            context_blocks.append(
                f"Document: {doc.title} (Type: {doc_type_str})\n"
                f"Content: {chunk.content}"
            )
            sources.append({
                "document_id": doc.id,
                "document_title": doc.title,
                "content": chunk.content,
                "chunk_index": chunk.chunk_index
            })
            document_ids.add(doc.id)
            if doc.event_id:
                event_ids.add(doc.event_id)

        for event in memory_events:
            event_text = f"Memory Event: {event.title}"
            if event.city or event.country:
                event_text += f" (Location: {event.city or ''} {event.country or ''})"
            if event.description:
                event_text += f"\nDescription: {event.description}"
            context_blocks.append(event_text)
            event_ids.add(event.id)

        # If no context found or client unavailable
        if not context_blocks or not client:
            answer = ""
            if sentiment_signal and sentiment_signal.get("sentiment") == "negative":
                answer = "It sounds like things have been feeling overwhelming lately. I am here to help you keep track of your tasks, documents, and priorities."
            elif sentiment_signal and sentiment_signal.get("sentiment") == "positive":
                answer = "That sounds wonderful! I am here to help answer questions about your connected memories and documents."
            else:
                answer = "Connected to your LifeSphere network. I can answer questions about your connected memories, documents, photos, and obligations."

            if client:
                system_instruction = (
                    "You are Orbit, an AI Assistant for LifeSphere Personal OS.\n"
                    "STRICT RULES:\n"
                    "1. DO NOT provide psychiatric or medical diagnoses. Do NOT diagnose depression, anxiety, or clinical disorders.\n"
                    "2. If the user shares feelings or emotional reflections, acknowledge their tone warmly, non-judgmentally, and supportively.\n"
                    "3. Keep your response concise, clear, and helpful."
                )
                prompt = f"User Message: \"{query}\"\nResponse:"
                try:
                    response = client.models.generate_content(
                        model=GEMINI_MODEL,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            temperature=0.3
                        )
                    )
                    if response and response.text:
                        answer = response.text
                except Exception as e:
                    logger.warning(f"Gemini fallback chat call warning: {e}")

            return {
                "answer": answer,
                "sources": sources,
                "memory_events": list(event_ids),
                "documents": list(document_ids),
                "sentiment_signal": sentiment_signal
            }

        merged_context = "\n\n---\n\n".join(context_blocks)

        system_instruction = (
            "You are Orbit, an AI Personal OS Assistant for LifeSphere. Answer the user's question "
            "using the provided memory events and document context blocks.\n"
            "STRICT RULES:\n"
            "1. Ground your factual claims in the provided memory and document context.\n"
            "2. If the user's message conveys emotional tone, acknowledge their feeling supportively and non-judgmentally. DO NOT provide clinical or psychiatric diagnoses.\n"
            "3. Reference memory titles or document titles in your explanation when stating facts.\n"
            "4. Keep your answer clear, concise, and helpful."
        )

        prompt = (
            f"Context blocks:\n{merged_context}\n\n"
            f"User Question: {query}\n"
            f"Grounded Answer:"
        )

        answer = None
        candidate_models = [GEMINI_MODEL, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"]
        # Deduplicate candidates preserving order
        candidate_models = list(dict.fromkeys(candidate_models))

        for model_name in candidate_models:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.1
                    )
                )
                if response and response.text:
                    answer = response.text
                    break
            except Exception as e:
                logger.warning(f"Gemini model '{model_name}' failed: {e}. Trying next fallback candidate...")

        if not answer:
            answer = "I found relevant document context in your vault, but AI answer generation is currently unavailable."

        return {
            "answer": answer,
            "sources": sources,
            "memory_events": list(event_ids),
            "documents": list(document_ids),
            "sentiment_signal": sentiment_signal
        }
