import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import type { Metadata } from "next";
import Link from "next/link";
import ReconnectGoogleButton from "@/components/auth/ReconnectGoogleButton";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const user = session.user as typeof session.user & { role: string };

  const accounts = await prisma.account.findMany({
    where: { userId: user.id },
    select: { providerId: true, refreshToken: true },
  });

  const googleAccount = accounts.find(
    (account) => account.providerId === "google",
  );
  const hasGoogleAccess = Boolean(googleAccount?.refreshToken);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-8 font-display text-3xl font-semibold text-ink">
        Settings
      </h1>

      <div className="space-y-6">
        {user.role === "YOUTUBER" && (
          <div className="surface-card flex items-center justify-between gap-4 p-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Creator billing
              </h2>
              <p className="mt-1 text-sm text-soft-ink">
                View your trial and pay for monthly access.
              </p>
            </div>
            <Link href="/billing" className="billing-primary-button">
              View billing
            </Link>
          </div>
        )}
        <div className="surface-card p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">
            Profile
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-xs text-muted-ink">Name</dt>
              <dd className="text-sm font-medium text-ink">{user.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-ink">Email</dt>
              <dd className="text-sm font-medium text-ink">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-ink">Role</dt>
              <dd className="text-sm font-medium text-ink">
                {user.role === "YOUTUBER" ? "Creator" : "Editor"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="surface-card p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink">
            Connected accounts
          </h2>
          <div className="flex items-center justify-between rounded-lg bg-panel px-4 py-3">
            <div className="flex items-center gap-3">
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              <span className="text-sm font-medium text-ink">Google</span>
            </div>
            <span
              className={`text-xs font-semibold ${hasGoogleAccess ? "text-signal-ink" : "text-muted-ink"}`}
            >
              {user.role === "YOUTUBER"
                ? hasGoogleAccess
                  ? "Ready to publish"
                  : "Reconnect required"
                : googleAccount
                  ? "Connected"
                  : "Not connected"}
            </span>
          </div>
          {user.role === "YOUTUBER" && !hasGoogleAccess && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-soft-ink">
                Reconnect your Google account to publish approved cuts.
              </p>
              <ReconnectGoogleButton />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
