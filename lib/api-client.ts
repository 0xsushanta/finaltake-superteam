type ApiErrorBody = {
  error?: string | { formErrors?: string[]; fieldErrors?: Record<string, string[]> };
};

export function getApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;

  const { error } = payload as ApiErrorBody;
  if (typeof error === "string") return error;

  if (error && typeof error === "object") {
    if (Array.isArray(error.formErrors) && error.formErrors.length > 0) {
      return error.formErrors.join(", ");
    }
    if (error.fieldErrors) {
      const first = Object.values(error.fieldErrors).flat().find(Boolean);
      if (first) return first;
    }
  }

  return fallback;
}

export async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(getApiErrorMessage(payload, `Request failed (${response.status})`));
  }
  return payload as T;
}

export async function postJson<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(getApiErrorMessage(payload, `Request failed (${response.status})`));
  }
  return payload as T;
}

type UploadOptions = {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  file: File;
  onProgress?: (percent: number) => void;
};

/**
 * Browser-side direct-to-storage PUT. We deliberately use XHR (instead of
 * fetch) because it exposes upload progress. No video bytes pass through a
 * Next.js route or Server Action.
 */
export function uploadWithProgress({
  url,
  method = "PUT",
  headers = {},
  file,
  onProgress,
}: UploadOptions): { promise: Promise<void>; abort: () => void } {
  const xhr = new XMLHttpRequest();

  const promise = new Promise<void>((resolve, reject) => {
    xhr.open(method, url);

    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else if (xhr.status === 403) {
        reject(new Error("Upload authorization expired. Retry to start a fresh upload."));
      } else if (xhr.status === 413) {
        reject(new Error("The storage provider rejected this file as too large."));
      } else {
        reject(new Error(`Storage upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error("Storage upload failed. Check your connection."));
    xhr.ontimeout = () => reject(new Error("Storage upload timed out"));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));

    xhr.send(file);
  });

  return { promise, abort: () => xhr.abort() };
}

export function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    error.name === "AbortError"
  ) || (error instanceof Error && error.name === "AbortError");
}
