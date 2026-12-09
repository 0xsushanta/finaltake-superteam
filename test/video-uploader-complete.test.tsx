import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import VideoUploader from "../components/video/VideoUploader";

const { requestUpload, confirmUpload, cancelUpload, uploadWithProgress } =
  vi.hoisted(() => ({
    requestUpload: vi.fn(),
    confirmUpload: vi.fn(),
    cancelUpload: vi.fn(),
    uploadWithProgress: vi.fn(),
  }));

vi.mock("@/hooks/use-upload", () => ({
  useRequestVideoUpload: () => ({ mutateAsync: requestUpload }),
  useConfirmVideoUpload: () => ({ mutateAsync: confirmUpload }),
  useCancelUpload: () => ({ mutateAsync: cancelUpload }),
}));
vi.mock("@/lib/api-client", () => ({
  isAbortError: () => false,
  uploadWithProgress,
}));
vi.mock("@/components/video/ThumbnailUploader", () => ({
  default: () => <div>Thumbnail uploader</div>,
}));

test("confirmed editor cut stays visible with its thumbnail action", async () => {
  requestUpload.mockResolvedValue({
    uploadSessionId: "session-1",
    objectKey: "cuts/cut.mp4",
    uploadUrl: "https://example.test/upload",
    method: "PUT",
    headers: {},
  });
  uploadWithProgress.mockReturnValue({
    promise: Promise.resolve(),
    abort: vi.fn(),
  });
  confirmUpload.mockResolvedValue({
    id: "video-1",
    fileName: "cut.mp4",
    fileSize: "1024",
  });
  const agent = createAgent();

  const { container } = render(
    <VideoUploader projectId="project-1" type="EDITED" />,
  );
  const file = new File([new Uint8Array(1024)], "cut.mp4", {
    type: "video/mp4",
  });
  fireEvent.change(container.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  });
  await userEvent.click(screen.getByRole("button", { name: "Upload video" }));

  await waitFor(() =>
    expect(screen.getByText("Upload complete and confirmed")).toBeTruthy(),
  );
  expect(confirmUpload).toHaveBeenCalledWith(
    expect.objectContaining({ type: "EDITED", projectId: "project-1" }),
  );
  expect(screen.getByText("Thumbnail uploader")).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Back to project" }).getAttribute("href"),
  ).toBe("/projects/project-1");
  expect(
    screen.queryByRole("button", { name: "Upload another video" }),
  ).toBeNull();

  for (const entry of agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")) {
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  }
});
