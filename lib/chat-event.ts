export type IncomingChatEvent = {
  type?: string;
  body?: unknown;
  timestamp?: unknown;
  requestId?: unknown;
  after?: unknown;
};

export function parseChatEvent(raw: string | Buffer): IncomingChatEvent | null {
  try {
    const value: unknown = JSON.parse(raw.toString());
    return value && typeof value === "object" && !Array.isArray(value)
      ? value as IncomingChatEvent
      : null;
  } catch {
    return null;
  }
}
