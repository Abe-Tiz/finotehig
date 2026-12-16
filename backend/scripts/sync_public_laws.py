"""Sync proclamations from justice.gov.et into shared_legal_corpus.

Run:  python -m scripts.sync_public_laws
Cron: 0 3 * * * (daily 3am)
"""

import os
import re
import requests
from bs4 import BeautifulSoup

from core.collections import Collections
from core.database import MongoDB, get_collection
from services.rag.embedding_service import chunk_text, embed_texts

BASE = os.getenv("JUSTICE_LAWS_URL", "https://justice.gov.et/en/laws/proclamations/")
TAG = "proclamation"


def _is_proclamation(title: str) -> bool:
    return bool(re.search(r"proclamation", title, re.I))


def _fetch(url: str) -> str:
    r = requests.get(url, timeout=30)
    r.raise_for_status()
    return r.text


def sync():
    MongoDB.init(
        uri=os.getenv("MONGO_URI", "mongodb://localhost:27017"),
        db_name=os.getenv("MONGO_DB", "catchy"),
    )
    col = get_collection(Collections.SHARED_LEGAL_CORPUS)

    soup = BeautifulSoup(_fetch(BASE), "html.parser")
    new = 0
    for link in soup.select("a[href]"):
        title = link.get_text(strip=True)
        if not title or not _is_proclamation(title):
            continue
        href = link["href"]
        url = href if href.startswith("http") else BASE.rstrip("/") + "/" + href.lstrip("/")
        law_id = url.rstrip("/").split("/")[-1]
        if not law_id or col.find_one({"source_id": law_id}):
            continue

        try:
            page = BeautifulSoup(_fetch(url), "html.parser").get_text(" ", strip=True)
        except Exception as e:
            print(f"  fetch failed: {url}: {e}")
            continue
        if len(page) < 200:
            continue

        chunks = chunk_text(page, chunk_size=900, overlap=120)
        vectors = embed_texts(chunks, as_documents=True,
                              titles=[title] * len(chunks))

        col.insert_many([
            {
                "source_type": TAG,
                "source_id":   law_id,
                "title":       title,
                "url":         url,
                "text":        chunk,
                "embedding":   vec,
                "chunk_index": i,
                "metadata": {
                    "jurisdiction": "Ethiopia",
                    "law_id":       law_id,
                    "published_date": None,
                },
            }
            for i, (chunk, vec) in enumerate(zip(chunks, vectors))
        ])
        new += 1
        print(f"indexed: {title[:60]} → {len(chunks)} chunks")

    print(f"Done. {new} new laws indexed.")


if __name__ == "__main__":
    sync()