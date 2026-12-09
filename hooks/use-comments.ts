import { useCallback, useEffect, useRef, useState } from "react";
import { CHAT_RETENTION_MS, unexpiredComments } from "@/lib/chat-retention";

export type Comment = {
  id: string;
  body: string;
  timestamp: number | null;
  createdAt: string;
  author: { name: string; image?: string | null };
};

export type NewComment = { body: string; timestamp?: number };

type ChatEvent =
  | { type: "message"; comment: Comment }
  | { type: "sync"; comments: Comment[]; hasMore: boolean }
  | { type: "ack"; requestId: string; comment: Comment }
  | { type: "error"; requestId: string; message: string };

type Pending = { resolve: () => void; reject: (error: Error) => void };

function mergeComments(current: Comment[], incoming: Comment[]) {
  const comments = new Map(current.map((comment) => [comment.id, comment]));
  for (const comment of incoming) comments.set(comment.id, comment);
  return unexpiredComments(
    [...comments.values()].sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    ),
  );
}

export function useProjectChat(projectId: string, initialComments: Comment[], initialHasOlder = false) {
  const [comments, setComments] = useState(() =>
    unexpiredComments(initialComments),
  );
  const [status, setStatus] = useState<"connecting" | "online" | "offline">(
    "connecting",
  );
  const [hasOlder, setHasOlder] = useState(initialHasOlder);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const commentsRef = useRef(unexpiredComments(initialComments));
  const pendingRef = useRef(new Map<string, Pending>());

  useEffect(() => {
    let stopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let connectTimer: ReturnType<typeof setTimeout> | null = null;
    let expiryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 1000;
    commentsRef.current = unexpiredComments(initialComments);
    setComments(commentsRef.current);
    setHasOlder(initialHasOlder);
    setStatus("connecting");

    function scheduleExpiry() {
      if (expiryTimer) clearTimeout(expiryTimer);
      const first = commentsRef.current[0];
      if (!first) return;
      const delay = Math.max(
        0,
        Date.parse(first.createdAt) + CHAT_RETENTION_MS - Date.now() + 1,
      );
      expiryTimer = setTimeout(() => {
        commentsRef.current = unexpiredComments(commentsRef.current);
        setComments(commentsRef.current);
        scheduleExpiry();
      }, delay);
    }

    function addComments(incoming: Comment[]) {
      const merged = mergeComments(commentsRef.current, incoming);
      commentsRef.current = merged;
      setComments(merged);
      scheduleExpiry();
    }

    function sync(
      socket: WebSocket,
      cursor?: { createdAt: string; id: string } | null,
    ) {
      const latest = commentsRef.current.at(-1);
      socket.send(
        JSON.stringify({
          type: "sync",
          after:
            cursor === undefined
              ? latest
                ? { createdAt: latest.createdAt, id: latest.id }
                : null
              : cursor,
        }),
      );
    }

    function connect() {
      if (stopped) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      let socket: WebSocket;
      try {
        socket = new WebSocket(
          `${protocol}//${window.location.host}/api/ws?projectId=${encodeURIComponent(projectId)}`,
        );
      } catch {
        setStatus("offline");
        scheduleRetry();
        return;
      }
      socketRef.current = socket;
      connectTimer = setTimeout(() => {
        if (socket.readyState === WebSocket.CONNECTING) {
          setStatus("offline");
          socket.close();
        }
      }, 10000);
      socket.onopen = () => {
        if (connectTimer) clearTimeout(connectTimer);
        retryDelay = 1000;
        setStatus("online");
        sync(socket);
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as ChatEvent;
          if (message.type === "message") addComments([message.comment]);
          if (message.type === "sync") {
            addComments(message.comments);
            const last = message.comments.at(-1);
            if (message.hasMore && last) {
              sync(socket, { createdAt: last.createdAt, id: last.id });
            }
          }
          if (message.type === "ack") {
            addComments([message.comment]);
            pendingRef.current.get(message.requestId)?.resolve();
            pendingRef.current.delete(message.requestId);
          }
          if (message.type === "error") {
            pendingRef.current
              .get(message.requestId)
              ?.reject(new Error(message.message));
            pendingRef.current.delete(message.requestId);
          }
        } catch {
          // Ignore malformed server events.
        }
      };
      socket.onclose = () => {
        if (connectTimer) clearTimeout(connectTimer);
        if (stopped) return;
        setStatus("offline");
        for (const pending of pendingRef.current.values()) {
          pending.reject(
            new Error("Chat disconnected. Try again in a moment."),
          );
        }
        pendingRef.current.clear();
        scheduleRetry();
      };
      socket.onerror = () => socket.close();
    }

    function scheduleRetry() {
      if (stopped) return;
      retryTimer = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
    }

    scheduleExpiry();
    connect();
    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (connectTimer) clearTimeout(connectTimer);
      if (expiryTimer) clearTimeout(expiryTimer);
      socketRef.current?.close();
      for (const pending of pendingRef.current.values()) {
        pending.reject(new Error("Chat closed."));
      }
      pendingRef.current.clear();
    };
  }, [projectId]);

  const loadOlder = useCallback(async () => {
    const first = commentsRef.current[0];
    if (!first || !hasOlder || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const params = new URLSearchParams({ beforeDate: first.createdAt, beforeId: first.id });
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/comments?${params}`);
      if (!response.ok) throw new Error("Could not load older messages.");
      const page = await response.json() as { comments: Comment[]; hasMore: boolean };
      const merged = mergeComments(commentsRef.current, page.comments);
      commentsRef.current = merged;
      setComments(merged);
      setHasOlder(page.hasMore);
    } finally {
      setLoadingOlder(false);
    }
  }, [projectId, hasOlder, loadingOlder]);

  const sendComment = useCallback((comment: NewComment) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      throw new Error("Chat is reconnecting. Try again in a moment.");
    }
    const requestId = crypto.randomUUID();
    return new Promise<void>((resolve, reject) => {
      pendingRef.current.set(requestId, { resolve, reject });
      try {
        socket.send(JSON.stringify({ type: "message", requestId, ...comment }));
      } catch {
        pendingRef.current.delete(requestId);
        reject(new Error("Could not post comment. Please try again."));
      }
    });
  }, []);

  return { comments, status, sendComment, hasOlder, loadingOlder, loadOlder };
}
