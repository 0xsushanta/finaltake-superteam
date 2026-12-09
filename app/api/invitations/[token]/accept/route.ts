import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { acceptProjectInvitation } from "@/lib/project-invitations";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return NextResponse.json(
      { error: "Sign in to accept this invitation" },
      { status: 401 },
    );
  if (session.user.role !== "EDITOR") {
    return NextResponse.json(
      { error: "Only an editor account can accept this invitation" },
      { status: 403 },
    );
  }

  try {
    const { token } = await params;
    const project = await acceptProjectInvitation(token, session.user.id);
    return NextResponse.json(project);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to accept invitation",
      },
      { status: 400 },
    );
  }
}
