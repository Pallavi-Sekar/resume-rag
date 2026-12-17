
import os
import httpx

from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from rag import extract_pdf, chunk_text, retrieve

load_dotenv()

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

    text = extract_pdf(pdf)

    resume_chunks = chunk_text(text)

    return {"message": "Resume uploaded successfully!"}


@app.post("/api/chat")
async def chat(question: Question):

    if not resume_chunks:
        return {"answer": "Please upload your resume first."}

    api_key = os.getenv("GEMINI_API_KEY")

    relevant_chunks = retrieve(resume_chunks, question.message)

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

    answer = response.json()["choices"][0]["message"]["content"]

    return {"answer": answer}
