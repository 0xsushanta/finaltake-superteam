import { NextResponse } from "next/server";

export type ApiErrorDetails = Record<string, unknown> | unknown[];

export function apiError(
  status: number,
  error: string,
  details?: ApiErrorDetails,
) {
  return NextResponse.json(
    details === undefined ? { error } : { error, details },
    { status },
  );
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/**
 * BigInt cannot be serialized by JSON.stringify. Video.fileSize is a BigInt in
 * Prisma, so every API response returns it as a decimal string.
 */
export function serializeVideo<T extends { fileSize: bigint }>(video: T) {
  return { ...video, fileSize: video.fileSize.toString() };
}
