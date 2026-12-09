import type { Metadata } from "next";
import Link from "next/link";
import { HueIcon, Icons } from "@/components/landing/icons";

export const metadata: Metadata = {
  title: "About",
  description:
    "Finaltake brings creators and editors into one video workflow, from source footage to YouTube publishing.",
};

const principles = [
  {
    icon: Icons.folder,
    tone: "blue" as const,
    title: "Keep the work together",
    body: "The brief, files, cuts and feedback live in the project they belong to.",
  },
  {
    icon: Icons.note,
    tone: "orange" as const,
    title: "Make feedback specific",
    body: "Notes attach to a moment in the video, so the next edit starts with context.",
  },
  {
    icon: Icons.lock,
    tone: "green" as const,
    title: "Keep the creator in control",
    body: "The creator approves the cut and publishes through their connected Google account.",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="l-container l-about-hero">
        <p className="l-document-eyebrow">About Finaltake</p>
        <h1 className="l-h1">A calmer way to get a video out.</h1>
        <p className="l-body-lg">
          Finaltake is a workspace for creators and editors. It keeps the handoff,
          review and final approval in one project, then lets the creator publish
          the approved cut to YouTube.
        </p>
      </section>

      <section className="l-container l-about-section" aria-labelledby="about-why">
        <div className="l-about-intro">
          <p className="l-document-eyebrow">Why we built it</p>
          <h2 id="about-why" className="l-h2">Less chasing. More making.</h2>
          <p className="l-body">
            A video can scatter across file links, chat threads and review notes.
            Finaltake gives both people one place to see the current work and what
            happens next.
          </p>
        </div>
        <div className="l-about-principles">
          {principles.map((principle) => (
            <article key={principle.title} className="l-about-principle">
              <HueIcon icon={principle.icon} tone={principle.tone} size={18} />
              <h3>{principle.title}</h3>
              <p>{principle.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="l-container l-about-section l-about-now" aria-labelledby="about-now">
        <div>
          <p className="l-document-eyebrow">Where things stand</p>
          <h2 id="about-now" className="l-h2">Open for beta.</h2>
        </div>
        <div>
          <p className="l-body">
            Creator includes a five-day free trial. The current workflow supports one
            creator and one editor per project. A broader Team plan is being
            scoped; its features and price are not available yet.
          </p>
          <div className="l-about-links">
            <Link href="/signup" className="l-btn l-btn-primary l-btn-lg">
              Start a project
            </Link>
            <Link href="/pricing" className="l-link l-link-quiet">
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
