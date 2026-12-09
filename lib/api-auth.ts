import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { creatorPaymentRequired } from "@/lib/creator-billing";
import { editorProjectOwnerId, projectOwnerHasAccess } from "@/lib/project-billing-access";

type SessionWithRole = {
  session: { id: string; token: string; userId: string; expiresAt: Date };
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image?: string | null;
    role: string;
  };
};

export async function getSessionOrError(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return {
      session: null as never,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const role = (session.user as { role?: string }).role;
  const path = new URL(request.url).pathname;
  if (role === "YOUTUBER" && !path.startsWith("/api/billing/")) {
    const paymentError = await creatorPaymentRequired(session.user.id);
    if (paymentError) return { session: null as never, error: paymentError };
  }
  if (role === "EDITOR" && path !== "/api/projects") {
    const ownerId = await editorProjectOwnerId(request);
    if (!ownerId || !(await projectOwnerHasAccess(ownerId))) {
      return { session: null as never, error: NextResponse.json({ error: "Project owner payment needed" }, { status: 402 }) };
    }
  }

  return {
    session: session as unknown as SessionWithRole,
    error: null,
  };
}
