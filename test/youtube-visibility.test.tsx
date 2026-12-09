import { expect, test, vi } from "vitest";
import { Readable } from "stream";
import { publishToYouTube } from "../lib/youtube";

const { insertVideo } = vi.hoisted(() => ({ insertVideo: vi.fn() }));

vi.mock("@/lib/database", () => ({
  prisma: {
    account: {
      findFirst: async () => ({
        accessToken: "access",
        refreshToken: "refresh",
      }),
    },
  },
}));
vi.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: class {
        setCredentials() {}
        on() {}
      },
    },
    youtube: () => ({ videos: { insert: insertVideo } }),
  },
}));

test("YouTube upload uses the creator's chosen visibility", async () => {
  insertVideo.mockResolvedValue({ data: { id: "youtube-1" } });

  await publishToYouTube(
    "creator-1",
    { title: "Demo", visibility: "public" },
    Readable.from(["video bytes"]),
  );

  expect(insertVideo).toHaveBeenCalledWith(
    expect.objectContaining({
      requestBody: expect.objectContaining({
        status: expect.objectContaining({ privacyStatus: "public" }),
      }),
    }),
  );
});
