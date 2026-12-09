import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/database";
import { projectOwnerHasAccess } from "@/lib/project-billing-access";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function appUrl() {
  return (
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000"
  );
}

export async function createProjectInvitation(
  projectId: string,
  inviterId: string,
) {
  const token = randomBytes(32).toString("base64url");

  await prisma.projectInvitation.create({
    data: {
      tokenHash: hashToken(token),
      projectId,
      inviterId,
    },
  });

  return {
    url: new URL(`/invite/${token}`, appUrl()).toString(),
  };
}

export async function projectInvitationError(token: string) {
  const invitation = await prisma.projectInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      acceptedAt: true,
      expiresAt: true,
      project: { select: { editorId: true } },
    },
  });

  if (!invitation) return "This invitation link is invalid.";
  if (invitation.acceptedAt || invitation.project.editorId)
    return "This invitation link has already been used.";
  if (invitation.expiresAt && invitation.expiresAt.getTime() < Date.now())
    return "This invitation link has expired.";
  return null;
}

export async function acceptProjectInvitation(token: string, userId: string) {
  const invitation = await prisma.projectInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      project: {
        select: { id: true, title: true, editorId: true, status: true },
      },
    },
  });

  if (!invitation) throw new Error("This invitation link is invalid.");
  if (!(await projectOwnerHasAccess(invitation.inviterId))) throw new Error("Project owner payment needed.");
  if (invitation.acceptedAt)
    throw new Error("This invitation link has already been used.");
  if (invitation.expiresAt && invitation.expiresAt.getTime() < Date.now())
    throw new Error("This invitation link has expired.");
  if (invitation.inviterId === userId)
    throw new Error("You cannot accept your own invitation.");
  if (invitation.invitedEmail) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (user?.email.toLowerCase() !== invitation.invitedEmail.toLowerCase()) {
      throw new Error(
        "Sign in with the email address that received this invitation.",
      );
    }
  }
  if (invitation.project.editorId && invitation.project.editorId !== userId) {
    throw new Error("This project already has an editor.");
  }

  return prisma.$transaction(async (transaction) => {
    const updated = await transaction.projectInvitation.updateMany({
      where: { id: invitation.id, acceptedAt: null },
      data: { acceptedAt: new Date(), acceptedById: userId },
    });
    if (updated.count !== 1)
      throw new Error("This invitation link has already been used.");

    const projectUpdate = await transaction.project.updateMany({
      where: { id: invitation.projectId, editorId: null },
      data: {
        editorId: userId,
        status:
          invitation.project.status === "DRAFT"
            ? "IN_PROGRESS"
            : invitation.project.status,
      },
    });
    if (projectUpdate.count !== 1)
      throw new Error("This project already has an editor.");
    return { id: invitation.project.id, title: invitation.project.title };
  });
}

export function invitationTokenHash(token: string) {
  return hashToken(token);
}
