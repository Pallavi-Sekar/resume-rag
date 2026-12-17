# Resume chat

Upload a PDF resume and ask questions about it. The React page talks to a Python API that chunks the resume, retrieves the matching passages, and answers from those passages.

## Run

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and upload a text-based PDF.

Set `GEMINI_API_KEY` in `.env`. The API has three routes: `POST /api/upload`, `POST /api/rag`, and `POST /api/chat`. Chat answers with Gemini 3.5 Flash using the passages from the resume.
