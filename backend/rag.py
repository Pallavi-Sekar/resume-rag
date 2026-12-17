"""Read a resume PDF and find the parts that match a question.

1. read_pdf turns the PDF into text.
2. split_into_chunks breaks that text into short pieces.
3. find_matching_chunks keeps the pieces that share words with the question.
"""

import re
from io import BytesIO

from pypdf import PdfReader


def read_pdf(file_bytes):
    pdf = PdfReader(BytesIO(file_bytes))
    pages = []
    for page in pdf.pages:
        text = page.extract_text() or ""
        if text.strip():
            pages.append(text.strip())
    return "\n".join(pages)


def split_into_chunks(text):
    words = text.split()
    if not words:
        return []

    chunk_size = 120
    overlap = 20
    chunks = []
    start = 0

    while start < len(words):
        piece = words[start : start + chunk_size]
        chunks.append(" ".join(piece))
        if start + chunk_size >= len(words):
            break
        start = start + chunk_size - overlap

    return chunks


def _words(text):
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def find_matching_chunks(chunks, question):
    question_words = _words(question)
    scored = []

    for chunk in chunks:
        shared = question_words & _words(chunk)
        scored.append((len(shared), chunk))

    scored.sort(reverse=True)
    best = [chunk for shared_count, chunk in scored[:3] if shared_count > 0]

    if best:
        return best
    if chunks:
        return [chunks[0]]
    return []

