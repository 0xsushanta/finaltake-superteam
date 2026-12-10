import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { type LegalSection } from "@/components/landing/LegalPage";
import { legalEmail, legalOperator } from "@/components/landing/legal-contact";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "Terms for using Finaltake during beta.",
};

const sections: LegalSection[] = [
  {
    id: "agreement",
    title: "Agreement",
    content: (
      <p>
        These terms govern your use of Finaltake, operated by {legalOperator}.
        By using the service, you agree to these terms and our{" "}
        <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not
        use the service.
      </p>
    ),
  },
  {
    id: "service",
    title: "The beta service",
    content: (
      <p>
        Finaltake lets a creator and an assigned editor work on a video project,
        review an edited cut, and publish an approved video through the
        creator&apos;s connected Google account. Creator access is free for five
        days from account creation. After that, each verified payment of the
        quoted SOL amount on Solana devnet or mainnet extends access for one
        month. On mainnet, an eligible wallet token can be swapped to SOL as
        part of the payment. Payments are manual and do not renew automatically.
        Devnet SOL has no cash value, and the paying wallet covers Solana
        network fees. See the <Link href="/pricing">pricing page</Link> for
        current details.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and access",
    content: (
      <p>
        Sign-in uses Google. You are responsible for keeping access to your
        Google account secure and for activity under your Finaltake account.
        Creators decide which editor to invite and should only share project
        access with people they trust. Do not access another person&apos;s
        project without permission.
      </p>
    ),
  },
  {
    id: "your-content",
    title: "Your content",
    content: (
      <p>
        You retain rights to the videos, images, text and other material you
        add. You give Finaltake permission to store, process and show that
        material to project participants as needed to provide the service, and
        to send an approved video and thumbnail to YouTube when the creator
        chooses to publish. You are responsible for having the rights and
        permissions needed to upload, share and publish your content.
      </p>
    ),
  },
  {
    id: "publishing",
    title: "YouTube publishing",
    content: (
      <p>
        Finaltake uses YouTube API Services. A creator must approve a cut before
        publishing it through Finaltake. The creator chooses whether the video
        is public, unlisted, or private before uploading it to YouTube. By using
        Finaltake&apos;s YouTube features, you also agree to be bound by the{" "}
        <a
          href="https://www.youtube.com/t/terms"
          target="_blank"
          rel="noreferrer"
        >
          YouTube Terms of Service
        </a>
        . YouTube is a separate service with its own rules and availability.
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    content: (
      <p>
        Do not use Finaltake to upload unlawful content, infringe others&apos;
        rights, interfere with the service, probe other accounts or projects, or
        evade usage and security limits. We may restrict access when needed to
        protect users or the service.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes",
    content: (
      <p>
        Finaltake is in beta and may have interruptions, errors or changes. Keep
        copies of important source files and published work. We may update these
        terms by posting a revised version with a new date. Continued use after
        an update means you accept the revised terms.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <p>
        Questions about these terms can be sent to {legalOperator} at{" "}
        <a href={`mailto:${legalEmail}`}>{legalEmail}</a>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms and Conditions"
      intro="The rules for using Finaltake during beta, including project content, account access and YouTube publishing."
      sections={sections}
    />
  );
}
