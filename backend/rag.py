
import re
from io import BytesIO

from pypdf import PdfReader


# Extract text from PDF
def extract_pdf(data: bytes) -> str:

    pdf = PdfReader(BytesIO(data))

    text = ""

    for page in pdf.pages:
        text += page.extract_text() or ""

    return text


# Split text into smaller chunks
def chunk_text(text: str, size: int = 700):

    chunks = []

    start = 0

    while start < len(text):

        end = start + size

        chunk = text[start:end]

        chunks.append(chunk)

        start = end - 100

    return chunks


# Get words from text
def get_words(text: str):

    words = re.findall(r"[a-z0-9]+", text.lower())

    return set(words)


# Find relevant chunks based on the question
def retrieve(chunks, question, k=3):

    question_words = get_words(question)

    scores = []

    for chunk in chunks:

        chunk_words = get_words(chunk)

        score = len(question_words & chunk_words)

        scores.append((score, chunk))

    scores.sort(reverse=True)

    results = []

    for score, chunk in scores[:k]:

        results.append(chunk)

    return results
