import type { Metadata } from "next";
import LegalPage, { type LegalSection } from "@/components/landing/LegalPage";
import { legalEmail, legalOperator } from "@/components/landing/legal-contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Finaltake handles account, project and YouTube data.",
};

const sections: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who operates Finaltake",
    content: (
      <p>
        Finaltake is operated by {legalOperator}. This policy explains how
        information is handled when you visit the site or use the beta service.
      </p>
    ),
  },
  {
    id: "data-we-use",
    title: "Information we use",
    content: (
      <>
        <p>
          Finaltake handles the information needed to run your video projects:
        </p>
        <ul>
          <li>
            <strong>Account and sign-in:</strong> your Google account name,
            email, profile image and account identifier, plus session records
            such as IP address and browser information.
          </li>
          <li>
            <strong>Project content:</strong> titles, briefs, deadlines, editor
            assignments, uploaded videos and thumbnails, comments, review notes
            and approvals.
          </li>
          <li>
            <strong>YouTube connection:</strong> Google authorization tokens and
            granted scopes, used to publish an approved video and thumbnail to
            the creator&apos;s channel. Finaltake stores the resulting YouTube
            video ID and URL.
          </li>
          <li>
            <strong>Service operation:</strong> session cookies, upload records
            and request data needed for security, rate limits and
            troubleshooting.
          </li>
          <li>
            <strong>Payments:</strong> payment request references, the SOL
            amount, the selected network and token, wallet addresses,
            transaction signatures and access dates. Wallet addresses and
            transactions on Solana devnet and mainnet are publicly visible.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-it",
    title: "How we use it",
    content: (
      <p>
        We use account data to sign you in and show your role. We use project
        content to let creators and assigned editors upload, review and approve
        work. When the creator chooses to publish, Finaltake uses the connected
        Google account to upload the approved cut to YouTube with the visibility
        the creator selects. We use payment records to verify Creator access and
        session and request data to operate and protect the service.
      </p>
    ),
  },
  {
    id: "sharing",
    title: "Who can see or receive it",
    content: (
      <>
        <p>
          A project&apos;s creator and assigned editor can see the project
          information needed for their work. Finaltake uses service providers
          for Google sign-in, YouTube publishing, database and file storage, and
          session and rate-limit storage. Solana RPC providers process payment
          checks; the devnet connection uses Alchemy. CoinGecko supplies price
          and token market data, and Jupiter supplies token information and swap
          routes for eligible mainnet token payments. Project content is sent to
          YouTube only when the creator starts publishing.
        </p>
        <p>We do not sell your personal information or project content.</p>
      </>
    ),
  },
  {
    id: "google-and-youtube",
    title: "Google and YouTube",
    content: (
      <>
        <p>
          Finaltake uses YouTube API Services. Google&apos;s own handling of
          your information is described in the{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noreferrer"
          >
            Google Privacy Policy
          </a>
          . You can review or revoke Finaltake&apos;s access in your{" "}
          <a
            href="https://security.google.com/settings/security/permissions"
            target="_blank"
            rel="noreferrer"
          >
            Google account permissions
          </a>
          . Revoking access stops future publishing through that connection.
          Videos already published to YouTube remain in your YouTube account;
          manage or remove them there.
        </p>
      </>
    ),
  },
  {
    id: "storage-and-retention",
    title: "Storage and retention",
    content: (
      <p>
        Account, project and file data is stored while it is needed to provide
        Finaltake. Project chat messages disappear after 12 hours and are
        removed from the active database by a background cleanup. The beta does
        not currently provide a self-service account or project deletion
        control. If you want stored data removed, contact us at the address
        below. Revoking Google access alone does not remove your Finaltake
        projects or videos already uploaded to YouTube.
      </p>
    ),
  },
  {
    id: "choices",
    title: "Your choices and requests",
    content: (
      <p>
        You can stop using Finaltake, revoke Google access at any time, or
        request access to, correction of, or deletion of your Finaltake data by
        emailing <a href={`mailto:${legalEmail}`}>{legalEmail}</a>. Please write
        from the email address associated with your account so we can verify the
        request. Deleting Finaltake data does not delete content from YouTube.
      </p>
    ),
  },
  {
    id: "changes-and-contact",
    title: "Changes and contact",
    content: (
      <p>
        We may update this policy as the service changes. The date at the top of
        this page shows the latest version. For privacy questions or requests,
        contact {legalOperator} at{" "}
        <a href={`mailto:${legalEmail}`}>{legalEmail}</a>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="What Finaltake needs to run a project, how it is used, and the controls you have over your data."
      sections={sections}
    />
  );
}
