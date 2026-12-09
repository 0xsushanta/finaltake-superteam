"use client";

import { useState } from "react";
import Link from "next/link";
import GoogleButton from "@/components/auth/GoogleButton";
import RoleSelector from "@/components/auth/RoleSelector";

export default function SignupForm({ inviteToken }: { inviteToken?: string }) {
  const [selectedRole, setRole] = useState("YOUTUBER");
  const role = inviteToken ? "EDITOR" : selectedRole;

  return (
    <div className="auth-form">
      <RoleSelector value={role} onChange={setRole} inviteOnly={Boolean(inviteToken)} />

      <GoogleButton
        flow="sign-up"
        role={role}
        errorCallbackURL={
          inviteToken
            ? `/signup?invite=${encodeURIComponent(inviteToken)}`
            : "/signup"
        }
        callbackURL={
          inviteToken
            ? `/invite/${encodeURIComponent(inviteToken)}?accept=1`
            : "/dashboard"
        }
      />

      <p className="auth-switch">
        Already have an account? <Link href={inviteToken ? `/login?invite=${encodeURIComponent(inviteToken)}` : "/login"}>Sign in</Link>
      </p>
      <p className="auth-consent">
        By continuing, you agree to the <Link href="/terms">Terms</Link> and{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </div>
  );
}
