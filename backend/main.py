
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from rag import find_matching_chunks, read_pdf, split_into_chunks

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

app = FastAPI(title="Resume RAG")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

resume_chunks = []


class Question(BaseModel):
    message: str


@app.post("/api/upload")
async def upload_resume(file: UploadFile = File(...)):
    global resume_chunks

    pdf = await file.read()

    text = read_pdf(pdf)

    resume_chunks = split_into_chunks(text)

    if not resume_chunks:
        return {"answer": "No readable text in that PDF."}

    return {"filename": file.filename or "resume.pdf"}


@app.post("/api/chat")
async def chat(question: Question):

    if not resume_chunks:
        return {"answer": "Please upload your resume first."}

    api_key = os.getenv("GEMINI_API_KEY")

    relevant_chunks = find_matching_chunks(resume_chunks, question.message)

    context = "\n\n".join(relevant_chunks)

    prompt = f"""
    You are a resume assistant.

    Answer questions using only the resume information below.
    If the answer is not available, say so.
    Speak naturally and clearly.

    Resume:
    {context}

    Question:
    {question.message}
    """

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": "gemini-3.5-flash",
                    "messages": [
                        {"role": "user", "content": prompt}
                    ],
                    "temperature": 0.2
                }
            )
        data = response.json()
    except httpx.HTTPError:
        return {"answer": "Gemini did not respond. Try asking again."}
    try:
        answer = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        return {"answer": "Gemini could not answer. Try again."}

    return {"answer": answer}
