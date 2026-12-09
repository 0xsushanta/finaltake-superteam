import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { creatorBilling } from "@/lib/creator-billing";

export default async function ProjectsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  if (session.user.role === "YOUTUBER" && !(await creatorBilling(session.user.id)).active) redirect("/billing");
  return children;
}
