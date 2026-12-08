import { redis } from "@/lib/redis";

/**
 * Cache keys are namespaced and can be invalidated after an upload changes a
 * project or its video list. Redis is never the source of truth; every failure
 * here is best-effort.
 */
export function projectCacheKeys(projectId: string): string[] {
  return [
    `project:${projectId}`,
    `project:${projectId}:videos`,
    `videos:${projectId}`,
  ];
}

export async function invalidateProjectCache(projectId: string): Promise<void> {
  try {
    await redis.del(...projectCacheKeys(projectId));
  } catch {
    // Redis is used for acceleration only. A cache miss must never fail an
    // upload that already succeeded in Postgres and object storage.
    console.warn("[cache] project cache invalidation failed");
  }
}
