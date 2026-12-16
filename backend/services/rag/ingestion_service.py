"""Ingestion: file → text → chunks → vectors (Gemini task-aware)."""

from __future__ import annotations
import os
from io import BytesIO

from core.file_handler import read_file
from core.logger import get_logger
from models.ai_embedding import delete_by_source, insert_chunks
from services.rag.embedding_service import chunk_text, embed_texts

log = get_logger(__name__)

def extract_text_from_file(storage_url, *, nonce_b64, checksum, file_type) -> str:
    raw = read_file(storage_url, nonce_b64=nonce_b64, checksum=checksum)
    if file_type == "pdf":
        return _extract_pdf(raw)
    if file_type == "docx":
        return _extract_docx(raw)
    if file_type in ("jpg", "jpeg", "png"):
        return _extract_image_ocr(raw)
    return ""

def _extract_pdf(raw: bytes) -> str:
    try:
        import pdfplumber
        parts = []
        with pdfplumber.open(BytesIO(raw)) as pdf:
            for page in pdf.pages:
                t = page.extract_text() or ""
                if t.strip():
                    parts.append(t)
        if parts:
            return "\n\n".join(parts)
    except Exception as e:
        log.warning("pdfplumber failed: %s", e)

    from pypdf import PdfReader
    reader = PdfReader(BytesIO(raw))
    return "\n\n".join((p.extract_text() or "") for p in reader.pages)

def _extract_docx(raw: bytes) -> str:
    from docx import Document
    doc = Document(BytesIO(raw))
    return "\n".join(p.text for p in doc.paragraphs if p.text.strip())

def _extract_image_ocr(raw: bytes) -> str:
    try:
        from PIL import Image
        import pytesseract
        return pytesseract.image_to_string(Image.open(BytesIO(raw)), lang="eng+amh")
    except Exception as e:
        log.warning("OCR failed: %s", e)
        return ""


def ingest_document(document: dict) -> dict:
    """
    Central ingestion pipeline. Works for both Case Documents and Legal Library.
    """
    doc_id = document["_id"]
    #  Use distinct source types for better AI filtering
    source_type = document.get("_source_type", "case_document") 
    
    delete_by_source(source_type=source_type, source_id=doc_id)

    text = extract_text_from_file(
        document["storage_url"],
        nonce_b64=document.get("encryption_nonce"),
        checksum=document.get("checksum"),
        file_type=document.get("file_type", "pdf"),
    )
    
    if not text.strip():
        log.warning(f" No text extracted from {doc_id} ({document.get('file_name')})")
        return {"document_id": str(doc_id), "chunks": 0, "reason": "no_text"}

    chunks = chunk_text(text)
    if not chunks:
        return {"document_id": str(doc_id), "chunks": 0, "reason": "no_chunks"}

    #  Embed with the document title for better retrieval
    title = document.get("file_name") or document.get("title") or "Untitled"
    vectors = embed_texts(
        chunks,
        as_documents=True,
        titles=[title] * len(chunks),
    )

    chunk_docs = [
        {
            "text": chunk,
            "embedding": vec,
            "chunk_index": i,
            "metadata": {
                "title": title,
                "case_id": str(document["case_id"]) if document.get("case_id") else None,
                "category": document.get("category"),
            },
        }
        for i, (chunk, vec) in enumerate(zip(chunks, vectors))
    ]

    #  Map owner_id correctly (handles uploaded_by for legal docs)
    owner_id = document.get("owner_id") or document.get("uploaded_by")

    count = insert_chunks(
        owner_id=str(owner_id),
        source_type=source_type,
        source_id=doc_id,
        chunks=chunk_docs,
        model=os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-2"),
    )
    
    log.info(f" Successfully embedded {count} chunks for {source_type} {doc_id}")
    return {"document_id": str(doc_id), "chunks": count}



