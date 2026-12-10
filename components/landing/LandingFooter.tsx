import Link from "next/link";
import Brand from "@/components/Brand";
import { GitHubMark } from "./icons";

const GITHUB_URL = "https://github.com/0xsushanta/finaltake-superteam";

const groups = [
  {
    title: "Product",
    links: [
      { href: "/#workflow", label: "Workflow", external: false },
      { href: "/#payments", label: "Payments", external: false },
      { href: "/pricing", label: "Pricing", external: false },
      { href: "/#faq", label: "FAQ", external: false },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in", external: false },
      { href: "/signup", label: "Start a project", external: false },
    ],
  },
  {
    title: "Finaltake",
    links: [
      { href: "/about", label: "About", external: false },
      { href: GITHUB_URL, label: "GitHub", external: true },
      { href: `${GITHUB_URL}/issues`, label: "Issues", external: true },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy Policy", external: false },
      { href: "/terms", label: "Terms and Conditions", external: false },
    ],
  },
];

export default function LandingFooter() {
  return (
    <footer className="l-footer">
      <div className="l-container">
        <div className="l-footer-grid">
          <div className="l-footer-brand">
            <Link href="/" className="l-brand" aria-label="Finaltake home">
              <Brand />
            </Link>
            <p className="l-footer-tagline">
              Keep creators and editors on one project, from the first file to
              the creator&apos;s approval.
            </p>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="l-link l-link-quiet l-footer-github"
            >
              <GitHubMark size={14} />
              View the repository
            </a>
          </div>

          {groups.map((group) => (
            <nav
              key={group.title}
              className="l-footer-col"
              aria-label={group.title}
            >
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={`${group.title}-${link.label}`}>
                    {link.external ? (
                      <a href={link.href} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href}>{link.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="l-footer-bottom">
          <p>
            &copy; {new Date().getFullYear()} Finaltake. All rights reserved.
          </p>
          <p>
            YouTube is a third-party service. Channel access stays with the
            creator.
          </p>
        </div>
      </div>
    </footer>
  );
}
