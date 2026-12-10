import type { Metadata } from "next";
import Link from "next/link";
import FAQ from "@/components/landing/FAQ";
import {
  comparison,
  creatorFeatures,
  teamFeatures,
} from "@/components/landing/plans";
import {
  IconCheckFillDuo18,
  IconChevronRightFillDuo18,
} from "@/components/landing/icons";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Try Creator free for five days, then pay $5 manually for a month with Solana mainnet or devnet.",
};

export default function PricingPage() {
  return (
    <>
      <section className="l-page-hero l-container">
        <h1 className="l-h1">One place for the whole video.</h1>
        <p className="l-body-lg">
          Try Creator free for five days. Then pay manually on Solana for each
          month of access.
        </p>
      </section>

      <section className="l-container" aria-label="Plans">
        <div className="l-page-plans">
          <article className="l-card l-plan l-page-plan">
            <div className="l-plan-head">
              <div>
                <h2 className="l-plan-name">Creator</h2>
                <p className="l-plan-for">One creator and one editor</p>
              </div>
              <span className="l-pill">5 days free</span>
            </div>
            <div className="l-price-row">
              <span className="l-price">$5</span>
              <span className="l-price-note">/ month after trial</span>
            </div>
            <p className="l-plan-copy">
              Keep footage, cuts, review and approval in one project.
            </p>
            <div className="l-plan-action">
              <Link
                href="/signup"
                className="l-btn l-btn-primary l-btn-lg l-btn-block"
              >
                Start a project <IconChevronRightFillDuo18 size={15} />
              </Link>
            </div>
            <p className="l-plan-footnote">
              Mainnet accepts SOL or eligible wallet tokens. Devnet SOL is a
              test option with no cash value. Payments do not renew
              automatically.
            </p>
            <div className="l-plan-list">
              {creatorFeatures.map((feature) => (
                <p key={feature} className="l-plan-item">
                  <IconCheckFillDuo18 size={14} />
                  {feature}
                </p>
              ))}
            </div>
          </article>
          <article className="l-plan l-plan-quiet l-page-plan">
            <div>
              <h2 className="l-plan-name">Team</h2>
              <p className="l-plan-for">For more creators and editors</p>
            </div>
            <div className="l-price-row">
              <span className="l-price">Planned</span>
            </div>
            <p className="l-plan-copy">
              Shared workspaces and flexible roles are being scoped.
            </p>
            <div className="l-plan-list">
              {teamFeatures.map((feature) => (
                <p key={feature} className="l-plan-item">
                  {feature}
                </p>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section
        className="l-section l-container l-compare"
        aria-labelledby="compare-title"
      >
        <div className="l-compare-head">
          <h2 id="compare-title" className="l-h2">
            Compare the plans
          </h2>
          <p className="l-body">
            Creator includes a five-day trial. Team features are planned.
          </p>
        </div>
        <div className="l-compare-wrap">
          <table className="l-compare-table">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Creator</th>
                <th scope="col">Team, planned</th>
              </tr>
            </thead>
            {comparison.map((group) => (
              <tbody key={group.title}>
                <tr className="l-compare-group">
                  <th scope="rowgroup" colSpan={3}>
                    {group.title}
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{row.creator}</td>
                    <td>{row.team}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <FAQ variant="pricing" />
    </>
  );
}
