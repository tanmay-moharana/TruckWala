import { useEffect, useState } from "react";

const HEARTBEAT_MS = 4_000;
const STORAGE_KEY = "indian-lo-fi-presence-id";

function getSessionId() {
  const existing = sessionStorage.getItem(STORAGE_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  sessionStorage.setItem(STORAGE_KEY, id);
  return id;
}

async function postPresence(path: string, id: string) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
    keepalive: true,
  });
  if (!res.ok) throw new Error("presence failed");
  const data = (await res.json()) as { count?: number };
  return typeof data.count === "number" ? data.count : 1;
}

export function OnlineBadge() {
  const [count, setCount] = useState(1);

  useEffect(() => {
    const id = getSessionId();
    let cancelled = false;

    const beat = async () => {
      try {
        const next = await postPresence("/api/presence/heartbeat", id);
        if (!cancelled) setCount(Math.max(1, next));
      } catch {
        if (!cancelled) setCount(1);
      }
    };

    void beat();
    const timer = window.setInterval(() => void beat(), HEARTBEAT_MS);

    const leave = () => {
      void postPresence("/api/presence/leave", id).catch(() => {});
    };
    window.addEventListener("pagehide", leave);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);

  return (
    <div className="online" aria-live="polite">
      <span className="online-dot" aria-hidden="true">
        <span className="online-ping" />
        <span className="online-core" />
      </span>
      <span className="online-count">{count}</span>
      <span className="online-label">online</span>
    </div>
  );
}
