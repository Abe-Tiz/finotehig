"""Search the shared public law corpus AND live internet via Gemini."""

from __future__ import annotations
import os
from datetime import datetime, timedelta
from google import genai
from google.genai import types

from services.rag.embedding_service import embed_query
from core.collections import Collections
from core.database import get_collection
from core.logger import get_logger

log = get_logger(__name__)


def _local_search(query_vec, limit, source_types, min_sim):
    filt = {}
    if source_types:
        filt["source_type"] = {"$in": source_types}
    pipeline = [
        {"$vectorSearch": {
            "index": "public_law_vector_index",
            "path": "embedding",
            "queryVector": query_vec,
            "numCandidates": max(limit * 10, 100),
            "limit": limit,
            **({"filter": filt} if filt else {}),
        }},
        {"$addFields": {"score": {"$meta": "vectorSearchScore"}}},
        {"$match": {"score": {"$gte": min_sim}}},
    ]
    return list(get_collection(Collections.SHARED_LEGAL_CORPUS).aggregate(pipeline))




def search_internet(query: str, max_results: int = 5) -> list[dict]:
    """Uses Gemini's Google Search Grounding to find live Ethiopian laws."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        log.error("GEMINI_API_KEY is missing. Cannot perform web search.")
        return []

    client = genai.Client(api_key=api_key)
    
    # Force the model to search
    prompt = (
        f"You are a legal research assistant. You MUST use the Google Search tool to search the live internet. "
        f"Find the most recent and relevant official Ethiopian laws, proclamations, or regulations regarding: '{query}'. "
        f"Provide a concise summary of the legal position."
    )
    
    # DYNAMIC MODEL LOADING FROM .env
    primary_model = os.getenv("GEMINI_CHAT_MODEL", "gemini-3.8-flash").strip()
    fallback_env = os.getenv("GEMINI_FALLBACK_MODELS", "")
    
    models_to_try = [primary_model]
    if fallback_env:
        for m in fallback_env.split(","):
            m = m.strip()
            if m and m not in models_to_try:
                models_to_try.append(m)
                
    if not models_to_try:
        models_to_try = ["gemini-3.8-flash", "gemini-1.5-pro-latest"]

    for model_name in models_to_try:
        try:
            log.info(f"Attempting live web search with model: {model_name}")
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())]
                )
            )
            
            text = response.text or "No summary generated."
            
            results = [{
                "source_type": "internet",
                "source_id": "ai_summary",
                "title": f"AI Web Search Summary: {query}",
                "url": None,
                "snippet": text,
                "score": 1.0,
                "is_recent": True,
                "published_date": datetime.utcnow().strftime("%Y-%m-%d"),
            }]
            
            #  EXTRACT SOURCE URLS
            found_urls = 0
            if response.candidates and response.candidates[0].grounding_metadata:
                metadata = response.candidates[0].grounding_metadata
                if metadata.grounding_chunks:
                    for chunk in metadata.grounding_chunks:
                        if chunk.web and chunk.web.uri:
                            found_urls += 1
                            results.append({
                                "source_type": "internet",
                                "source_id": chunk.web.uri,
                                "title": chunk.web.title or "Official Source",
                                "url": chunk.web.uri,
                                "snippet": "Official source found via Google Search.",
                                "score": 0.9,
                                "is_recent": False,
                                "published_date": None,
                            })
                            
            log.info(f" Search successful with {model_name}. Found summary + {found_urls} source URLs.")
            return results[:max_results + 1]
            
        except Exception as e:
            err_msg = str(e)
            if "429" in err_msg:
                log.warning(f" QUOTA EXCEEDED (429) on {model_name}. You are out of API credits for this model.")
            else:
                log.warning(f"Search failed with model {model_name}: {err_msg}")

    # If all grounding models fail, try a standard generation as a fallback
    log.error(" All Search Grounding models failed. Trying fallback generation.")
    try:
        fallback_response = client.models.generate_content(
            model=primary_model,
            contents=f"Explain the legal position in Ethiopia regarding: '{query}'. Note: live web search is currently unavailable, this is based on general knowledge."
        )
        return [{
            "source_type": "internet",
            "source_id": "ai_fallback",
            "title": f"General Knowledge: {query}",
            "url": None,
            "snippet": fallback_response.text or "No information available.",
            "score": 0.8,
            "is_recent": False,
            "published_date": None,
        }]
    except Exception as fallback_error:
        log.error(f" Fallback generation also failed: {str(fallback_error)}")
        return []



def search(query: str, *, max_results: int = 10,
           source_types: list[str] | None = None,
           min_similarity: float = 0.30) -> list[dict]:
    
    internet_results = search_internet(query, max_results=max_results)
    
    local_results = []
    local_error = None
    try:
        # If this fails due to 429 Quota, we catch it here
        qvec = embed_query(query)
        rows = _local_search(qvec, max_results, source_types, min_similarity)
        recent_cutoff = datetime.utcnow() - timedelta(days=7)
        
        for r in rows:
            published = r.get("metadata", {}).get("published_date")
            is_recent = False
            if published:
                try:
                    is_recent = datetime.fromisoformat(published) >= recent_cutoff
                except Exception:
                    pass
            
            local_results.append({
                "source_type":    r.get("source_type") or "proclamation",
                "source_id":      str(r.get("source_id") or "local_doc"),
                "title":          r.get("title") or "Local Document",
                "url":            r.get("url"),
                "snippet":        (r.get("text") or "")[:300],
                "score":          round(r.get("score", 0), 3),
                "is_recent":      is_recent,
                "published_date": published,
            })
    except Exception as e:
        err_str = str(e).lower()
        if "429" in err_str or "quota" in err_str:
            local_error = "API Quota Exceeded. Cannot search local database."
        log.warning(f"Local DB search failed: {str(e)}")

    combined = internet_results + local_results
    
    # If EVERYTHING failed, return a fake result that tells the UI what went wrong
    if not combined and local_error:
        return [{
            "source_type": "system",
            "source_id": "error",
            "title": "Search Unavailable",
            "url": None,
            "snippet": "The AI service is currently out of quota. Please check your Google API billing settings or try again later.",
            "score": 0,
            "is_recent": False,
            "published_date": None
        }]

    log.info(f"Research search for '{query}' returned {len(internet_results)} web results and {len(local_results)} local results.")
    return combined


    
def get_proclamation(source_id: str) -> dict | None:
    return get_collection(Collections.SHARED_LEGAL_CORPUS).find_one(
        {"source_id": source_id, "source_type": "proclamation"},
        {"_id": 0},
    )