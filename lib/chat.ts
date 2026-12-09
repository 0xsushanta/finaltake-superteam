import { createClient } from "redis";
import type { WebSocket } from "ws";
import { prisma } from "@/lib/database";
import { projectOwnerHasAccess } from "@/lib/project-billing-access";
import { chatCutoff } from "@/lib/chat-retention";
import { parseChatEvent } from "@/lib/chat-event";

export type ChatComment = {
  id: string;
  body: string;
  timestamp: number | null;
  createdAt: string;
  author: { name: string; image: string | null };
};

type Cursor = { createdAt: string; id: string };
type ChatConnection = { projectId: string; userId: string; sessionToken: string };
type MessageEvent = { type: "message"; comment: ChatComment };

const connections = new Map<WebSocket, ChatConnection>();
const rooms = new Map<string, Set<WebSocket>>();
const instanceId = crypto.randomUUID();
const channelPrefix = "publisher:project:";
const channelSuffix = ":chat";
type RedisClient = ReturnType<typeof createClient>;
let clientsPromise: Promise<{
  publisher: RedisClient;
  subscriber: RedisClient;
} | null> | null = null;
let subscriptionQueue = Promise.resolve();
const subscribedRooms = new Set<string>();
let subscriptionRetry: ReturnType<typeof setTimeout> | null = null;

function redisConnectionUrl() {
  if (process.env.REDIS_URL) return process.env.REDIS_URL;
  const restUrl = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!restUrl || !token) return null;
  const endpoint = new URL(restUrl);
  return `rediss://default:${encodeURIComponent(token)}@${endpoint.hostname}:6379`;
}

function channel(projectId: string) {
  return `${channelPrefix}${projectId}${channelSuffix}`;
}

function send(socket: WebSocket, event: object) {
  if (socket.readyState !== socket.OPEN) return;
  try {
    socket.send(JSON.stringify(event));
  } catch {
    // A closing socket must not turn a saved comment into a failed post.
  }
}

async function hasChatAccess(socket: WebSocket) {
  const connection = connections.get(socket);
  if (!connection) return false;
  try {
    const [session, project] = await Promise.all([
      prisma.session.findUnique({
        where: { token: connection.sessionToken },
        select: { userId: true, expiresAt: true },
      }),
      prisma.project.findUnique({
        where: { id: connection.projectId },
        select: { ownerId: true, editorId: true },
      }),
    ]);
    if (session?.userId === connection.userId && session.expiresAt > new Date() &&
      project && (project.ownerId === connection.userId || project.editorId === connection.userId) &&
      await projectOwnerHasAccess(project.ownerId)) return true;
  } catch {
    // A failed authority check cannot permit another chat action.
  }
  socket.close();
  unregisterChatSocket(socket);
  return false;
}

async function broadcast(projectId: string, event: MessageEvent) {
  await Promise.allSettled([...(rooms.get(projectId) || [])].map(async (socket) => {
    if (await hasChatAccess(socket)) send(socket, event);
  }));
}

function redisClients() {
  const url = redisConnectionUrl();
  if (!url) return Promise.resolve(null);
  if (!clientsPromise) {
    const publisher = createClient({
      url,
      socket: {
        connectTimeout: 5000,
        reconnectStrategy: (retries) =>
          retries > 2 ? new Error("Redis unavailable") : 250 * retries,
      },
    });
    const subscriber = publisher.duplicate();
    publisher.on("error", () => undefined);
    subscriber.on("error", () => undefined);
    clientsPromise = Promise.all([publisher.connect(), subscriber.connect()])
      .then(() => ({ publisher, subscriber }))
      .catch((error) => {
        publisher.destroy();
        subscriber.destroy();
        clientsPromise = null;
        subscribedRooms.clear();
        throw error;
      });
  }
  return clientsPromise;
}

function updateSubscription(projectId: string) {
  const operation = subscriptionQueue.then(async () => {
    const clients = await redisClients();
    if (!clients) return;
    if (rooms.get(projectId)?.size && !subscribedRooms.has(projectId)) {
      await clients.subscriber.subscribe(channel(projectId), (payload) => {
        try {
          const published = JSON.parse(payload) as {
            origin: string;
            event: MessageEvent;
          };
          if (
            published.origin !== instanceId &&
            published.event.type === "message"
          )
            void broadcast(projectId, published.event);
        } catch {
          // Ignore malformed pub/sub payloads.
        }
      });
      subscribedRooms.add(projectId);
    } else if (!rooms.get(projectId)?.size && subscribedRooms.has(projectId)) {
      await clients.subscriber.unsubscribe(channel(projectId));
      subscribedRooms.delete(projectId);
    }
  });
  subscriptionQueue = operation.catch(() => {
    if (subscriptionRetry || rooms.size === 0) return;
    subscriptionRetry = setTimeout(() => {
      subscriptionRetry = null;
      for (const activeProjectId of rooms.keys())
        void updateSubscription(activeProjectId).catch(() => undefined);
    }, 5000);
    subscriptionRetry.unref();
  });
  return operation;
}

export function registerChatSocket(
  projectId: string,
  userId: string,
  sessionToken: string,
  socket: WebSocket,
) {
  connections.set(socket, { projectId, userId, sessionToken });
  const room = rooms.get(projectId) || new Set<WebSocket>();
  const wasEmpty = room.size === 0;
  room.add(socket);
  rooms.set(projectId, room);
  if (wasEmpty) void updateSubscription(projectId).catch(() => undefined);
}

export function unregisterChatSocket(socket: WebSocket) {
  const connection = connections.get(socket);
  if (!connection) return;
  connections.delete(socket);
  const room = rooms.get(connection.projectId);
  room?.delete(socket);
  if (room?.size === 0) {
    rooms.delete(connection.projectId);
    void updateSubscription(connection.projectId).catch(() => undefined);
  }
}

export function deleteExpiredChat() {
  return prisma.comment.deleteMany({
    where: { createdAt: { lte: chatCutoff() } },
  });
}

export async function createAndPublishComment(
  projectId: string,
  userId: string,
  body: string,
  timestamp?: number,
) {
  const comment = await prisma.comment.create({
    data: { body, timestamp, projectId, authorId: userId },
    include: { author: { select: { name: true, image: true } } },
  });
  const event: MessageEvent = {
    type: "message",
    comment: { ...comment, createdAt: comment.createdAt.toISOString() },
  };
  void broadcast(projectId, event);
  void redisClients()
    .then((clients) =>
      clients?.publisher.publish(
        channel(projectId),
        JSON.stringify({ origin: instanceId, event }),
      ),
    )
    .catch(() => undefined);
  return event.comment;
}

async function syncComments(
  socket: WebSocket,
  projectId: string,
  after: unknown,
) {
  let cursor: Cursor | null = null;
  if (after !== null) {
    if (
      typeof after !== "object" ||
      !after ||
      !("createdAt" in after) ||
      !("id" in after)
    )
      return;
    const value = after as Cursor;
    if (typeof value.createdAt !== "string" || typeof value.id !== "string")
      return;
    if (!Number.isFinite(Date.parse(value.createdAt))) return;
    cursor = value;
  }
  const createdAt = cursor ? new Date(cursor.createdAt) : null;
  const comments = await prisma.comment.findMany({
    where: {
      projectId,
      createdAt: { gt: chatCutoff() },
      ...(createdAt && cursor
        ? {
            OR: [
              { createdAt: { gt: createdAt } },
              { createdAt, id: { gt: cursor.id } },
            ],
          }
        : {}),
    },
    include: { author: { select: { name: true, image: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 101,
  });
  send(socket, {
    type: "sync",
    comments: comments.slice(0, 100).map((comment) => ({
      ...comment,
      createdAt: comment.createdAt.toISOString(),
    })),
    hasMore: comments.length > 100,
  });
}

export async function handleChatMessage(
  socket: WebSocket,
  raw: string | Buffer,
) {
  const connection = connections.get(socket);
  if (!connection) return;
  if (!(await hasChatAccess(socket))) return;
  const event = parseChatEvent(raw);
  if (!event) return;
  if (event.type === "sync") {
    await syncComments(socket, connection.projectId, event.after).catch(
      () => undefined,
    );
    return;
  }
  if (event.type !== "message" || typeof event.body !== "string") return;
  const body = event.body.trim().slice(0, 5000);
  if (!body) return;
  const timestamp =
    typeof event.timestamp === "number" &&
    Number.isInteger(event.timestamp) &&
    event.timestamp >= 0
      ? event.timestamp
      : undefined;
  const requestId = typeof event.requestId === "string" ? event.requestId : "";
  try {
    const comment = await createAndPublishComment(
      connection.projectId,
      connection.userId,
      body,
      timestamp,
    );
    send(socket, { type: "ack", requestId, comment });
  } catch {
    send(socket, {
      type: "error",
      requestId,
      message: "Could not post comment. Please try again.",
    });
  }
}
