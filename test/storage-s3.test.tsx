import { S3Client } from "@aws-sdk/client-s3";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import {
  createThumbnailUploadUrl,
  createVideoUploadUrl,
  getDownloadUrl,
  getObjectMetadata,
} from "../lib/storage";

beforeAll(() => {
  vi.stubEnv("AWS_ENDPOINT_URL_S3", "https://storage.example.test");
  vi.stubEnv("AWS_ACCESS_KEY_ID", "test-access-key");
  vi.stubEnv("AWS_SECRET_ACCESS_KEY", "test-secret-key");
  vi.stubEnv("AWS_REGION", "us-east-2");
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("video and thumbnail URLs sign PUTs in the assets bucket", async () => {
  const video = await createVideoUploadUrl("videos/project/raw/file.mp4", "video/mp4");
  const thumbnail = await createThumbnailUploadUrl(
    "thumbnails/project/image.png",
    "image/png",
  );

  for (const [signed, path, contentType] of [
    [video, "/assets/videos/project/raw/file.mp4", "video/mp4"],
    [thumbnail, "/assets/thumbnails/project/image.png", "image/png"],
  ] as const) {
    const url = new URL(signed.url);
    expect(url.host).toBe("storage.example.test");
    expect(url.pathname).toBe(path);
    expect(url.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
    expect(signed.method).toBe("PUT");
    expect(signed.headers["Content-Type"]).toBe(contentType);
  }
});

test("download URLs are short lived and object metadata comes from HEAD", async () => {
  const download = await getDownloadUrl("assets", "videos/project/raw/file.mp4");
  expect(new URL(download.url).searchParams.get("X-Amz-Expires")).toBe("300");
  expect(download.method).toBe("GET");

  const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({
    ContentLength: 1234,
    ETag: '"etag"',
    LastModified: new Date("2026-11-23T00:00:00.000Z"),
  } as never);

  expect(await getObjectMetadata("assets", "videos/project/raw/file.mp4")).toEqual({
    key: "videos/project/raw/file.mp4",
    size: 1234,
    etag: '"etag"',
    lastModified: "2026-11-23T00:00:00.000Z",
  });
  expect(send).toHaveBeenCalledOnce();

  send.mockRejectedValueOnce({ name: "NotFound", $metadata: { httpStatusCode: 404 } });
  expect(await getObjectMetadata("assets", "videos/project/raw/missing.mp4")).toBeNull();
});
