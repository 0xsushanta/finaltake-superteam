import { google } from "googleapis";
import { prisma } from "@/lib/database";
import type { Readable } from "stream";
import type { YouTubeVisibility } from "@/lib/publishing-details";

export async function getYouTubeClient(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, providerId: "google" },
  });
  if (!account?.refreshToken) {
    throw new Error("YouTube not connected — no refresh token");
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  );

  oauth2Client.setCredentials({
    access_token: account.accessToken,
    refresh_token: account.refreshToken,
  });

  oauth2Client.on("tokens", async (tokens) => {
    await prisma.account.update({
      where: { id: account.id },
      data: {
        accessToken: tokens.access_token,
        accessTokenExpiresAt: tokens.expiry_date
          ? new Date(tokens.expiry_date)
          : null,
      },
    });
  });

  return google.youtube({ version: "v3", auth: oauth2Client });
}

export async function publishToYouTube(
  userId: string,
  project: {
    title: string;
    description?: string | null;
    visibility: YouTubeVisibility;
  },
  videoStream: Readable,
  thumbnailStream?: Readable,
) {
  const youtube = await getYouTubeClient(userId);

  const res = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: project.title,
        description: project.description || "",
      },
      status: {
        privacyStatus: project.visibility,
        selfDeclaredMadeForKids: false,
      },
    },
    media: { body: videoStream },
  });

  const videoId = res.data.id;

  if (thumbnailStream && videoId) {
    await youtube.thumbnails.set({
      videoId,
      media: { body: thumbnailStream },
    });
  }

  return {
    videoId,
    url: `https://youtube.com/watch?v=${videoId}`,
  };
}
