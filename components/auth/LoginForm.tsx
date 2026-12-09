import Link from "next/link";
import GoogleButton from "@/components/auth/GoogleButton";

export default function LoginForm({ inviteToken }: { inviteToken?: string }) {
  const signupUrl = inviteToken
    ? `/signup?invite=${encodeURIComponent(inviteToken)}`
    : "/signup";
  const errorUrl = inviteToken
    ? `/login?invite=${encodeURIComponent(inviteToken)}`
    : "/login";
  return (
    <div className="auth-form">
      <GoogleButton
        flow="sign-in"
        errorCallbackURL={errorUrl}
        callbackURL={
          inviteToken
            ? `/invite/${encodeURIComponent(inviteToken)}?accept=1`
            : "/dashboard"
        }
      />

      <p className="auth-switch">
        Don&apos;t have an account? <Link href={signupUrl}>Sign up</Link>
      </p>
      <p className="auth-consent">
        By continuing, you agree to the <Link href="/terms">Terms</Link> and{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </div>
  );
}
