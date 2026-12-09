import { createServer } from "node:http";
import next from "next";
import { config } from "dotenv";
import { WebSocketServer } from "ws";
import type { WebSocket } from "ws";
import { isAllowedWebSocketOrigin } from "@/lib/ws-origin";

const dev = process.env.NODE_ENV !== "production";

function requestHeaders(request: import("node:http").IncomingMessage) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  return headers;
}

async function main() {
  const env = dev ? "development" : "production";
  config({
    path: [`.env.${env}.local`, ".env.local", `.env.${env}`, ".env"],
    quiet: true,
  });
  const hostname = process.env.HOSTNAME || "localhost";
  const port = Number(process.env.PORT || 3000);

  const server = createServer();
  const app = next({ dev, hostname, port, httpServer: server });
  const handler = app.getRequestHandler();
  await app.prepare();
  const { auth } = await import("@/lib/auth");
  const { prisma } = await import("@/lib/database");
  const { projectOwnerHasAccess } = await import("@/lib/project-billing-access");
  const {
    deleteExpiredChat,
    handleChatMessage,
    registerChatSocket,
    unregisterChatSocket,
  } = await import("@/lib/chat");

  const cleanupChat = () =>
    void deleteExpiredChat().catch((error) =>
      console.error("Could not remove expired chat messages", error),
    );
  cleanupChat();
  setInterval(cleanupChat, 5 * 60 * 1000).unref();

  const sockets = new WebSocketServer({ noServer: true });

  const onUpgrade = async (
    request: import("node:http").IncomingMessage,
    socket: import("node:stream").Duplex,
    head: Buffer,
  ) => {
    try {
      const url = new URL(
        request.url || "/",
        `http://${request.headers.host || hostname}`,
      );
      if (!isAllowedWebSocketOrigin(request.headers.origin, process.env.BETTER_AUTH_URL)) {
        socket.destroy();
        return;
      }
      const session = await auth.api.getSession({
        headers: requestHeaders(request),
      });
      if (!session) {
        socket.destroy();
        return;
      }
      const projectId = url.searchParams.get("projectId");
      const project = projectId
        ? await prisma.project.findUnique({ where: { id: projectId } })
        : null;

      if (
        !projectId ||
        !project ||
        (project.ownerId !== session.user.id &&
          project.editorId !== session.user.id) ||
        !(await projectOwnerHasAccess(project.ownerId))
      ) {
        socket.destroy();
        return;
      }

      sockets.handleUpgrade(request, socket, head, (webSocket) => {
        sockets.emit("connection", webSocket, projectId, session.user.id, session.session.token);
      });
    } catch (error) {
      console.error("WebSocket upgrade failed", error);
      socket.destroy();
    }
  };
  // Next owns upgrades for development HMR. Route only chat upgrades to ws,
  // before EventEmitter dispatches them to Next's upgrade listener.
  server.on("upgrade", () => undefined);
  const emit = server.emit.bind(server);
  server.emit = ((event: string, ...args: unknown[]) => {
    if (event === "upgrade") {
      const [request, socket, head] = args as [
        import("node:http").IncomingMessage,
        import("node:stream").Duplex,
        Buffer,
      ];
      if (request.url?.split("?", 1)[0] === "/api/ws") {
        void onUpgrade(request, socket, head);
        return true;
      }
    }
    return emit(event, ...args);
  }) as typeof server.emit;
  server.on("request", (request, response) => {
    void handler(request, response);
  });

  sockets.on(
    "connection",
    (socket: WebSocket, projectId: string, userId: string, sessionToken: string) => {
      registerChatSocket(projectId, userId, sessionToken, socket);
      socket.on("message", (data) => {
        void handleChatMessage(socket, data.toString()).catch((error) => {
          console.error("Chat message failed", error);
          socket.close();
        });
      });
      const cleanup = () => unregisterChatSocket(socket);
      socket.on("close", cleanup);
      socket.on("error", cleanup);
    },
  );

  server.listen(port, hostname, () => {
    console.log(`> Finaltake ready on http://${hostname}:${port}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
