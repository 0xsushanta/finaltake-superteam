import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getEntrySession } from "@/lib/entry-session";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; error?: string }>;
}) {
  const { invite, error } = await searchParams;
  const session = await getEntrySession();
  if (session) {
    redirect(invite ? `/invite/${encodeURIComponent(invite)}?accept=1` : "/dashboard");
  }
  if (error === "signup_disabled") {
    redirect(
      invite
        ? `/signup?invite=${encodeURIComponent(invite)}&error=signup_disabled`
        : "/signup?error=signup_disabled",
    );
  }
  return (
    <>
      <div className="auth-intro">
        <h1>Sign in</h1>
        <p>
          {invite
            ? "Sign in to accept your project invitation."
            : "Continue to your projects with Google."}
        </p>
      </div>
      {error && (
        <p className="auth-error auth-login-error" role="alert">
          {error === "state_mismatch"
            ? "This Google sign-in attempt expired or was already used. Please try again."
            : "Google sign-in did not finish. Please try again."}
        </p>
      )}
      <LoginForm inviteToken={invite} />
    </>
  );
}
