import "allo-font/allo.css";
import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";
import "./landing.css";
import type { Metadata } from "next";
import QueryProvider from "@/components/providers/QueryProvider";
import AgentBridge from "@/components/providers/AgentBridge";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Finaltake — Send the cut. Keep the channel.",
    template: "%s | Finaltake",
  },
  description:
    "Keep footage, review and creator approval in one project. Publish to YouTube from the creator's channel and pay for access with Solana.",
  applicationName: "Finaltake",
  keywords: [
    "YouTube workflow",
    "creator collaboration",
    "video review workflow",
    "editor handoff",
    "secure publishing",
    "YouTube automation",
    "content production pipeline",
    "Solana payments",
  ],
  authors: [{ name: "Finaltake Team" }],
  creator: "Finaltake Team",
  publisher: "Finaltake",
  category: "technology",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Finaltake",
    title: "Finaltake — Send the cut. Keep the channel.",
    description:
      "Bring footage, review notes, approval and YouTube publishing into one workspace. Pay for Creator access on Solana.",
    images: [
      {
        url: "/finaltake-og.svg",
        width: 1200,
        height: 630,
        alt: "Finaltake workflow studio social preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Finaltake — Send the cut. Keep the channel.",
    description:
      "Keep footage, edits, review and creator approval together. Publish to YouTube without sharing channel passwords.",
    images: ["/finaltake-og.svg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [{ url: "/finaltake-mark.svg", type: "image/svg+xml" }],
    shortcut: "/finaltake-mark.svg",
    apple: [{ url: "/finaltake-mark.svg", type: "image/svg+xml" }],
  },
  other: {
    "theme-color": "#0b0b0d",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="bg-canvas text-ink antialiased">
        <QueryProvider>
          <AgentBridge />
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}
