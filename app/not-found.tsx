import Link from "next/link";
import Brand from "@/components/Brand";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6 py-20 text-ink">
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Finaltake home">
          <Brand />
        </Link>
        <p className="mt-16 font-mono text-sm tabular-nums text-brand">404</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Page not found.</h1>
        <p className="mt-4 max-w-md text-base leading-6 text-soft-ink">This page may have moved. Your projects are still in your workspace.</p>
        <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-[#fafafa] px-5 text-sm font-medium text-[#111113] hover:bg-white">Go to Finaltake</Link>
      </div>
    </main>
  );
}
