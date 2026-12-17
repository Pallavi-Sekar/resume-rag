import { useEffect, useRef, useState } from "react";

const SUGGESTIONS = [
  "Summarize my background",
  "What roles have I held?",
  "What skills stand out?",
  "Where did I study?",
];

async function readError(response) {
  try {
    const data = await response.json();
    return data.detail || "Something went wrong.";
  } catch {
    return "Something went wrong.";
  }
}

export default function App() {
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const threadRef = useRef(null);

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json())
      .then(setStatus)
      .catch(() => setError("Backend is not running. Start it on port 8000."));
  }, []);

  useEffect(() => {
    const node = threadRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy]);

  async function uploadFile(file) {
    if (!file) return;
    setError("");
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await fetch("/api/resume", { method: "POST", body });
      if (!response.ok) throw new Error(await readError(response));
      const next = await response.json();
      setStatus(next);
      setMessages([
        {
          role: "assistant",
          content: `I've read ${next.filename}. Ask me about your experience, skills, education, or projects.`,
          sources: [],
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function clearResume() {
    setError("");
    const response = await fetch("/api/resume", { method: "DELETE" });
    setStatus(await response.json());
    setMessages([]);
    setDraft("");
  }

  async function send(text) {
    const message = (text ?? draft).trim();
    if (!message || busy || !status?.ready) return;
    setDraft("");
    setError("");
    const history = messages
      .filter((item) => item.role === "user" || item.role === "assistant")
      .slice(-6)
      .map(({ role, content }) => ({ role, content }));
    const nextMessages = [...messages, { role: "user", content: message }];
    setMessages(nextMessages);
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json();
      setMessages([
        ...nextMessages,
        { role: "assistant", content: data.answer, sources: data.sources || [], mode: data.mode },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const ready = Boolean(status?.ready);

  return (
    <main>
      <h1>Resume chat</h1>
      <p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          disabled={uploading}
          onChange={(event) => {
            uploadFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {uploading && " Reading…"}
      </p>

      <div className="thread" ref={threadRef}>
        {messages.length === 0 && (
          <p className="note">{ready ? "Ask a question about your resume." : "Upload a PDF, then ask a question."}</p>
        )}
        {messages.map((message, index) => (
          <p key={index} className={message.role}>
            <strong>{message.role === "user" ? "You" : "Bot"}: </strong>
            {message.content}
            {message.sources?.length > 0 && (
              <details>
                <summary>Passages used</summary>
                {message.sources.map((source, sourceIndex) => (
                  <span key={sourceIndex}>{source.text}</span>
                ))}
              </details>
            )}
          </p>
        ))}
        {busy && <p className="note">Looking through the resume…</p>}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <input
          value={draft}
          placeholder={ready ? "Ask a question" : "Upload a resume first"}
          disabled={!ready || busy}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" disabled={!ready || busy || !draft.trim()}>
          Send
        </button>
      </form>

      {error && <p className="error">{error}</p>}
    </main>
  );
}
