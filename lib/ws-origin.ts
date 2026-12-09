export function isAllowedWebSocketOrigin(origin: string | undefined, appUrl: string | undefined) {
  if (!origin || !appUrl) return false;
  try {
    return new URL(origin).origin === new URL(appUrl).origin;
  } catch {
    return false;
  }
}
