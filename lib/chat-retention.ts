export const CHAT_RETENTION_MS = 12 * 60 * 60 * 1000;

export function chatCutoff(now = Date.now()) {
  return new Date(now - CHAT_RETENTION_MS);
}

export function unexpiredComments<T extends { createdAt: string }>(
  comments: T[],
  now = Date.now(),
) {
  const cutoff = now - CHAT_RETENTION_MS;
  return comments.filter((comment) => Date.parse(comment.createdAt) > cutoff);
}
