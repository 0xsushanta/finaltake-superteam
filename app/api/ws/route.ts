// WebSocket upgrades are handled by the ws server in server.ts. This route only
// answers ordinary HTTP requests to the same endpoint.
export function GET() {
  return new Response("WebSocket upgrade required", {
    status: 426,
    headers: { Upgrade: "websocket" },
  });
}
