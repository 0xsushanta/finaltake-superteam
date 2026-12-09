import assert from "node:assert/strict";
import test from "node:test";

import {
  formatFileSize,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  validateThumbnailUpload,
  validateVideoUpload,
} from "../lib/upload-config.ts";
import {
  buildThumbnailObjectKey,
  buildVideoObjectKey,
  isThumbnailObjectKeyForProject,
  isVideoObjectKeyForProject,
} from "../lib/object-keys.ts";
import {
  canDownloadVideo,
  canConfirmVideoUpload,
  getThumbnailUploadAccess,
  getVideoUploadAccess,
} from "../lib/upload-access.ts";
import { verifyUploadedObject } from "../lib/upload-verify.ts";

const PROJECT_ID = "3f8d58c8-0f61-4f20-bc4c-9c2a8f4b1a11";
const OTHER_PROJECT_ID = "7b1a7f7a-8f7d-4a09-bb9e-c67f5f1a2b22";
const OWNER_ID = "user-owner";
const EDITOR_ID = "user-editor";
const OBJECT_ID = "a3f59a4b-7dc1-4c8c-8b19-0d6c27f0c123";

test("video upload validation accepts supported types", () => {
  assert.deepEqual(validateVideoUpload("clip.mp4", "video/mp4", 1024), {
    ok: true,
    extension: "mp4",
  });
  assert.equal(validateVideoUpload("clip.mov", "video/quicktime", 1024).ok, true);
  assert.equal(validateVideoUpload("clip.webm", "video/webm", 1024).ok, true);
  assert.equal(validateVideoUpload("clip.mkv", "video/x-matroska", 1024).ok, true);
});

test("video upload validation rejects unsupported MIME types", () => {
  const result = validateVideoUpload("clip.avi", "video/x-msvideo", 1024);
  assert.equal(result.ok, false);
  assert.equal(result.status, 415);
});

test("video upload validation rejects extension/MIME mismatches", () => {
  const result = validateVideoUpload("clip.mp4", "video/webm", 1024);
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
});

test("video upload validation rejects oversized files", () => {
  const result = validateVideoUpload("clip.mp4", "video/mp4", MAX_VIDEO_SIZE_BYTES + 1);
  assert.equal(result.ok, false);
  assert.equal(result.status, 413);
});

test("video upload validation rejects unsafe file names", () => {
  assert.equal(validateVideoUpload("../clip.mp4", "video/mp4", 1024).ok, false);
  assert.equal(validateVideoUpload("clip\n.mp4", "video/mp4", 1024).ok, false);
});

test("thumbnail validation enforces image types and size", () => {
  assert.equal(validateThumbnailUpload("thumb.jpg", "image/jpeg", 1024).ok, true);
  assert.equal(validateThumbnailUpload("thumb.png", "image/png", 1024).ok, true);
  assert.equal(validateThumbnailUpload("thumb.webp", "image/webp", 1024).ok, true);
  assert.equal(validateThumbnailUpload("thumb.gif", "image/gif", 1024).ok, false);
  assert.equal(
    validateThumbnailUpload("thumb.png", "image/png", MAX_THUMBNAIL_SIZE_BYTES + 1).ok,
    false,
  );
});

test("object keys follow the required conventions", () => {
  const videoKey = buildVideoObjectKey(PROJECT_ID, "RAW", "mp4", OBJECT_ID);
  assert.equal(videoKey, `videos/${PROJECT_ID}/raw/${OBJECT_ID}.mp4`);

  const thumbnailKey = buildThumbnailObjectKey(PROJECT_ID, "webp", OBJECT_ID);
  assert.equal(thumbnailKey, `thumbnails/${PROJECT_ID}/${OBJECT_ID}.webp`);
});

test("object key verification binds keys to project and upload type", () => {
  const rawKey = buildVideoObjectKey(PROJECT_ID, "RAW", "mp4", OBJECT_ID);
  assert.equal(isVideoObjectKeyForProject(rawKey, PROJECT_ID, "RAW"), true);
  assert.equal(isVideoObjectKeyForProject(rawKey, PROJECT_ID, "EDITED"), false);
  assert.equal(isVideoObjectKeyForProject(rawKey, OTHER_PROJECT_ID, "RAW"), false);
  assert.equal(isVideoObjectKeyForProject(`${rawKey}.exe`, PROJECT_ID, "RAW"), false);

  const thumbnailKey = buildThumbnailObjectKey(PROJECT_ID, "png", OBJECT_ID);
  assert.equal(isThumbnailObjectKeyForProject(thumbnailKey, PROJECT_ID), true);
  assert.equal(isThumbnailObjectKeyForProject(thumbnailKey, OTHER_PROJECT_ID), false);
});

test("raw uploads are restricted to the owner and valid workflow states", () => {
  const draft = { ownerId: OWNER_ID, editorId: EDITOR_ID, status: "DRAFT" };
  assert.equal(getVideoUploadAccess(draft, OWNER_ID, "YOUTUBER", "RAW").allowed, true);
  assert.equal(getVideoUploadAccess(draft, EDITOR_ID, "EDITOR", "RAW").allowed, false);
  assert.equal(getVideoUploadAccess(draft, OWNER_ID, "EDITOR", "RAW").allowed, false);

  const inProgress = { ownerId: OWNER_ID, editorId: EDITOR_ID, status: "IN_PROGRESS" };
  assert.equal(getVideoUploadAccess(inProgress, OWNER_ID, "YOUTUBER", "RAW").allowed, true);
  assert.equal(getVideoUploadAccess(inProgress, EDITOR_ID, "EDITOR", "RAW").allowed, false);

  const inReview = { ownerId: OWNER_ID, editorId: EDITOR_ID, status: "IN_REVIEW" };
  const denied = getVideoUploadAccess(inReview, OWNER_ID, "YOUTUBER", "RAW");
  assert.equal(denied.allowed, false);
  assert.equal(denied.status, 409);
});

test("edited uploads are restricted to the assigned editor", () => {
  const inProgress = { ownerId: OWNER_ID, editorId: EDITOR_ID, status: "IN_PROGRESS" };
  assert.equal(getVideoUploadAccess(inProgress, EDITOR_ID, "EDITOR", "EDITED").allowed, true);
  assert.equal(getVideoUploadAccess(inProgress, OWNER_ID, "YOUTUBER", "EDITED").allowed, false);
  assert.equal(getVideoUploadAccess(inProgress, EDITOR_ID, "YOUTUBER", "EDITED").allowed, false);
  assert.equal(
    getVideoUploadAccess(
      { ...inProgress, status: "REVISION_REQUESTED" },
      EDITOR_ID,
      "EDITOR",
      "EDITED",
    ).allowed,
    true,
  );
  assert.equal(
    getVideoUploadAccess(
      { ...inProgress, status: "IN_REVIEW" },
      EDITOR_ID,
      "EDITOR",
      "EDITED",
    ).allowed,
    false,
  );
});

test("pending uploads cannot become new media after approval", () => {
  assert.equal(canConfirmVideoUpload("IN_REVIEW", "EDITED"), true);
  assert.equal(canConfirmVideoUpload("APPROVED", "EDITED"), false);
  assert.equal(canConfirmVideoUpload("PUBLISHING", "EDITED"), false);
  assert.equal(canConfirmVideoUpload("APPROVED", "RAW"), false);
});

test("download access distinguishes owner and editor rights", () => {
  const project = { ownerId: OWNER_ID, editorId: EDITOR_ID };
  assert.equal(canDownloadVideo(project, OWNER_ID, "EDITED"), true);
  assert.equal(canDownloadVideo(project, EDITOR_ID, "RAW"), true);
  assert.equal(canDownloadVideo(project, EDITOR_ID, "EDITED"), false);
  assert.equal(canDownloadVideo(project, "stranger", "RAW"), false);
});

test("thumbnail writes are limited to the owner or assigned editor", () => {
  const project = { ownerId: OWNER_ID, editorId: EDITOR_ID, status: "IN_REVIEW" };
  assert.equal(getThumbnailUploadAccess(project, EDITOR_ID, "EDITOR").allowed, true);
  assert.equal(getThumbnailUploadAccess(project, OWNER_ID, "YOUTUBER").allowed, true);
  assert.equal(getThumbnailUploadAccess(project, EDITOR_ID, "YOUTUBER").allowed, false);
  assert.equal(getThumbnailUploadAccess(project, "stranger", "EDITOR").allowed, false);
  assert.equal(getThumbnailUploadAccess({ ...project, status: "APPROVED" }, EDITOR_ID, "EDITOR").allowed, true);
  for (const status of ["PUBLISHING", "PUBLISHED", "FAILED"]) {
    assert.equal(getThumbnailUploadAccess({ ...project, status }, EDITOR_ID, "EDITOR").allowed, false);
  }
});

test("metadata verification rejects missing, oversized and mismatched objects", () => {
  const expectedSize = 2048;
  const maxSize = 4096;

  assert.equal(verifyUploadedObject(null, expectedSize, maxSize).ok, false);
  assert.equal(
    verifyUploadedObject({ key: "k", size: expectedSize + 1 }, expectedSize, maxSize).status,
    409,
  );
  assert.equal(
    verifyUploadedObject({ key: "k", size: maxSize + 1 }, maxSize + 1, maxSize).status,
    413,
  );
  assert.deepEqual(verifyUploadedObject({ key: "k", size: expectedSize }, expectedSize, maxSize), {
    ok: true,
  });
});

test("file sizes format for the upload UI", () => {
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1024), "1.00 KB");
  assert.equal(formatFileSize(5 * 1024 * 1024), "5.00 MB");
});
