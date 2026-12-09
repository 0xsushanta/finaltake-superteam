import { redirect } from "next/navigation";
import { getEntrySession } from "@/lib/entry-session";
import { projectInvitationError } from "@/lib/project-invitations";
import InviteAcceptance from "@/components/projects/InviteAcceptance";

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ accept?: string }>;
}) {
  const { token } = await params;
  const error = await projectInvitationError(token);
  if (error) return <InviteAcceptance token={token} initialError={error} />;

  const { accept } = await searchParams;
  if (accept !== "1") redirect(`/signup?invite=${encodeURIComponent(token)}`);

  const session = await getEntrySession();
  if (!session) redirect(`/signup?invite=${encodeURIComponent(token)}`);

  return <InviteAcceptance token={token} initialError={null} />;
}
