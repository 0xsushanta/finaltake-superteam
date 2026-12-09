import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import AppNav from "@/components/AppNav";
import AuthProvider from "@/components/providers/AuthProvider";
import Link from "next/link";
import { creatorBilling } from "@/lib/creator-billing";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) redirect("/login");

  const user = session.user as typeof session.user & { role: string };
  const billing = user.role === "YOUTUBER" ? await creatorBilling(user.id) : null;

  return (
    <AuthProvider
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
      }}
    >
      <div className="flex min-h-screen flex-col bg-canvas">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:text-canvas"
        >
          Skip to content
        </a>
        <AppNav user={user} billingReminder={billing?.paidAt ? { accessUntil: billing.accessUntil.toISOString(), initialNow: Date.now() } : null} />
        <main
          id="main"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
        >
          {children}
        </main>
        <footer className="border-t border-stroke px-4 py-5 text-xs text-muted-ink sm:px-6 lg:px-8">
          <nav className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-2" aria-label="About and legal">
            <Link href="/about" className="hover:text-ink">About</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-ink">Terms and Conditions</Link>
          </nav>
        </footer>
      </div>
    </AuthProvider>
  );
}
