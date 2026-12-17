import { useEffect, useRef, useState } from "react";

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
      const response = await fetch("/api/upload", { method: "POST", body });
      if (!response.ok) throw new Error(await readError(response));
      const next = await response.json();
      if (next.answer) throw new Error(next.answer);
      setStatus({ filename: file.name });
      setMessages([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function send(text) {
    const message = (text ?? draft).trim();
    if (!message || busy || !status?.filename) return;
    setDraft("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = await response.json();
      setMessages((current) => [...current, { role: "assistant", content: data.answer }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const ready = Boolean(status?.filename);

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
        {uploading ? " Reading…" : ready ? ` ${status.filename}` : null}
      </p>

      <div className="thread" ref={threadRef}>
        {messages.map((message, index) => (
          <p key={index}>{message.content}</p>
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
