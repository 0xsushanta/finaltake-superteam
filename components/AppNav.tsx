"use client";

import { useRouter } from "next/navigation";
import { LayoutDashboard, FolderPlus, Settings, LogOut } from "lucide-react";
import Brand from "@/components/Brand";
import { authClient } from "@/lib/auth-client";
import { useAuthStore } from "@/stores/auth-store";
import { Button } from "@ui-sdk/react/button";
import BillingReminderBell from "@/components/billing/BillingReminderBell";

type NavUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: string;
};

export default function AppNav({ user, billingReminder }: { user: NavUser; billingReminder?: { accessUntil: string; initialNow: number } | null }) {
  const router = useRouter();

  async function handleSignOut() {
    await authClient.signOut();
    useAuthStore.getState().clear();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stroke bg-canvas">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <a href="/dashboard" aria-label="Finaltake dashboard">
            <Brand />
          </a>
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Workspace">
            <a
              href="/dashboard"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-soft-ink transition hover:bg-panel hover:text-ink"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </a>
            {user.role === "YOUTUBER" && (
              <a
                href="/projects/new"
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-soft-ink transition hover:bg-panel hover:text-ink"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                New project
              </a>
            )}
            <a
              href="/settings"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-soft-ink transition hover:bg-panel hover:text-ink"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user.role === "YOUTUBER" && billingReminder && <BillingReminderBell {...billingReminder} />}
          <div className="hidden text-right min-[430px]:block">
            <p className="text-xs font-medium text-ink">{user.name}</p>
            <p className="text-[0.65rem] text-muted-ink">
              {user.role === "YOUTUBER" ? "Creator" : "Editor"}
            </p>
          </div>
          {user.image ? (
            <img
              src={user.image}
              alt={user.name}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-[#0b0b0d]">
              {user.name.charAt(0).toUpperCase()}
            </div>
          )}
          <Button
            onClick={handleSignOut}
            className="rounded-lg p-2 text-muted-ink transition hover:bg-panel hover:text-ink"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        <nav className="flex w-full items-center justify-between gap-2 border-t border-stroke pt-2 text-xs sm:hidden" aria-label="Mobile workspace">
          <a href="/dashboard" className="rounded-lg px-3 py-2 text-soft-ink hover:bg-panel hover:text-ink">Projects</a>
          {user.role === "YOUTUBER" && <a href="/projects/new" className="rounded-lg px-3 py-2 text-soft-ink hover:bg-panel hover:text-ink">New project</a>}
          <a href="/settings" className="rounded-lg px-3 py-2 text-soft-ink hover:bg-panel hover:text-ink">Settings</a>
        </nav>
      </div>
    </header>
  );
}
