import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { createProjectInvitation } from "@/lib/project-invitations";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    select: { id: true, ownerId: true, editorId: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (project.ownerId !== session.user.id) {
    return NextResponse.json(
      { error: "Only the project owner can invite editors" },
      { status: 403 },
    );
  }

  if (project.editorId) {
    return NextResponse.json(
      { error: "This project already has an editor" },
      { status: 409 },
    );
  }

  const inviteLimit = await rateLimit(session.user.id, "invite");
  if (!inviteLimit.success) return rateLimitResponse(inviteLimit);

  const invitation = await createProjectInvitation(
    project.id,
    session.user.id,
  );
  return NextResponse.json({ status: "pending", ...invitation }, { status: 201 });
}
