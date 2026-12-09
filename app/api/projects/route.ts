import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { projectOwnerHasAccess } from "@/lib/project-billing-access";
import { chatCutoff } from "@/lib/chat-retention";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  deadline: z.string().datetime().optional(),
});

export async function GET(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const role = session.user.role as string;

  const projects = await prisma.project.findMany({
    where:
      role === "YOUTUBER"
        ? { ownerId: session.user.id }
        : { editorId: session.user.id },
    include: {
      owner: { select: { id: true, name: true, image: true } },
      editor: { select: { id: true, name: true, image: true } },
      _count: {
        select: {
          videos: true,
          comments: { where: { createdAt: { gt: chatCutoff() } } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (role === "EDITOR") {
    const access = await Promise.all(projects.map((project) => projectOwnerHasAccess(project.ownerId)));
    return NextResponse.json(projects.filter((_, index) => access[index]));
  }
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  if (session.user.role !== "YOUTUBER") {
    return NextResponse.json(
      { error: "Only creators can create projects" },
      { status: 403 },
    );
  }

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const project = await prisma.project.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
      ownerId: session.user.id,
    },
  });

  return NextResponse.json(project, { status: 201 });
}
