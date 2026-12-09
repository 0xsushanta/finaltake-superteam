"use client";

import { useMutation } from "@tanstack/react-query";
import { postJson } from "@/lib/api-client";

export type VideoTypeValue = "RAW" | "EDITED";

export type UploadTicket = {
  uploadSessionId: string;
  objectKey: string;
  bucketName: string;
  uploadUrl: string;
  method: string;
  headers: Record<string, string>;
  uploadExpiresAt: string;
  sessionExpiresAt: string;
  maxFileSize: number;
};

export type ConfirmedVideo = {
  id: string;
  type: VideoTypeValue;
  fileName: string;
  fileSize: string;
  mimeType: string;
  duration: number | null;
  objectKey: string;
  bucketName: string;
  thumbnailKey: string | null;
  projectId: string;
  uploadedById: string;
  createdAt: string;
  updatedAt: string;
};

type RequestVideoUploadInput = {
  projectId: string;
  type: VideoTypeValue;
  fileName: string;
  fileSize: number;
  mimeType: string;
};

type ConfirmVideoUploadInput = {
  projectId: string;
  uploadSessionId: string;
  objectKey: string;
  type: VideoTypeValue;
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration?: number;
};

type RequestThumbnailUploadInput = {
  projectId: string;
  videoId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
};

type ConfirmThumbnailUploadInput = {
  projectId: string;
  videoId: string;
  uploadSessionId: string;
  objectKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
};

export function useRequestVideoUpload() {
  return useMutation({
    mutationFn: (input: RequestVideoUploadInput) =>
      postJson<UploadTicket>("/api/upload/request", input),
  });
}

export function useConfirmVideoUpload() {
  return useMutation({
    mutationFn: (input: ConfirmVideoUploadInput) =>
      postJson<ConfirmedVideo>("/api/upload/confirm", input),
  });
}

export function useCancelUpload() {
  return useMutation({
    mutationFn: (uploadSessionId: string) =>
      postJson<{ cancelled: boolean }>("/api/upload/cancel", { uploadSessionId }),
  });
}

export function useRequestThumbnailUpload() {
  return useMutation({
    mutationFn: (input: RequestThumbnailUploadInput) =>
      postJson<UploadTicket>("/api/upload/thumbnail", input),
  });
}

export function useConfirmThumbnailUpload() {
  return useMutation({
    mutationFn: (input: ConfirmThumbnailUploadInput) =>
      postJson<ConfirmedVideo>("/api/upload/thumbnail/confirm", input),
  });
}
