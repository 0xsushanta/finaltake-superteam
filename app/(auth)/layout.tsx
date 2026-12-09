import Link from "next/link";
import Brand from "@/components/Brand";
import "./auth.css";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="auth-shell">
      <header className="auth-header">
        <Link href="/" aria-label="Finaltake home" className="auth-brand">
          <Brand large />
        </Link>
        <Link href="/" className="auth-home-link">
          Back to home
        </Link>
      </header>

      <div className="auth-body">
        <main className="auth-main">
          <div className="auth-content">{children}</div>
          <footer className="auth-footer">
            <span>Try Creator free for five days.</span>
            <nav aria-label="Legal">
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
            </nav>
          </footer>
        </main>
      </div>
    </div>
  );
}
