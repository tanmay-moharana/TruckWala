import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

const TTL_MS = 15_000;

type PresenceStore = Map<string, number>;

function readJson(
  req: IncomingMessage,
): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}

function prune(sessions: PresenceStore) {
  const now = Date.now();
  for (const [id, seenAt] of sessions) {
    if (now - seenAt > TTL_MS) sessions.delete(id);
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

/**
 * Tracks live visitors on the Vite server via short heartbeats.
 * Each browser tab keeps a session id and pings /api/presence/heartbeat.
 */
export function presencePlugin(): Plugin {
  const sessions: PresenceStore = new Map();

  const middleware = async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const url = req.url?.split("?")[0];
    if (!url?.startsWith("/api/presence")) {
      next();
      return;
    }

    if (req.method === "POST" && url === "/api/presence/heartbeat") {
      const body = await readJson(req);
      const id = typeof body?.id === "string" ? body.id : null;
      if (!id) {
        sendJson(res, 400, { error: "missing id" });
        return;
      }
      sessions.set(id, Date.now());
      prune(sessions);
      sendJson(res, 200, { count: sessions.size });
      return;
    }

    if (req.method === "GET" && url === "/api/presence") {
      prune(sessions);
      sendJson(res, 200, { count: sessions.size });
      return;
    }

    if (req.method === "POST" && url === "/api/presence/leave") {
      const body = await readJson(req);
      const id = typeof body?.id === "string" ? body.id : null;
      if (id) sessions.delete(id);
      prune(sessions);
      sendJson(res, 200, { count: sessions.size });
      return;
    }

    next();
  };

  return {
    name: "local-presence",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
