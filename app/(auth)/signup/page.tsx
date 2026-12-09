import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getEntrySession } from "@/lib/entry-session";
import SignupForm from "@/components/auth/SignupForm";
import SignupRequiredToast from "@/components/auth/SignupRequiredToast";

export const metadata: Metadata = {
  title: "Sign up",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; error?: string }>;
}) {
  const { invite, error } = await searchParams;
  if (!invite && (await getEntrySession())) redirect("/dashboard");
  return (
    <>
      <div className="auth-intro">
        <h1>Sign up</h1>
        <p>
          {invite
            ? "You have been invited to join a project as an editor."
            : "Choose your role, then continue with Google."}
        </p>
      </div>
      {error === "signup_disabled" && <SignupRequiredToast invited={Boolean(invite)} />}
      {error && error !== "signup_disabled" && (
        <p className="auth-error auth-login-error" role="alert">
          Google sign-up did not finish. Please try again.
        </p>
      )}
      <SignupForm inviteToken={invite} />
    </>
  );
}
