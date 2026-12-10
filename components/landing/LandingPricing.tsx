import Link from "next/link";
import { IconCheckFillDuo18, IconChevronRightFillDuo18 } from "./icons";
import { creatorFeatures } from "./plans";

export default function LandingPricing() {
  return (
    <section id="pricing" className="l-section scroll-mt-24">
      <div className="l-container">
        <div className="l-section-head">
          <div className="l-section-head-copy">
            <h2 className="l-h2">Five days free. $5 each month after.</h2>
            <p className="l-body">
              Pay manually on Solana for each month. Use mainnet SOL or an
              eligible wallet token, or try devnet SOL with no cash value.
            </p>
          </div>
        </div>

        <div className="l-plans">
          <article className="l-card l-plan">
            <div className="l-plan-head">
              <div>
                <h3 className="l-plan-name">Creator</h3>
                <p className="l-plan-for">One creator and one editor</p>
              </div>
              <span className="l-pill">5 days free</span>
            </div>

            <div className="l-price-row">
              <span className="l-price">$5</span>
              <span className="l-price-note">/ month after trial</span>
            </div>
            <p className="l-plan-copy">
              The full workflow for a creator and their editor.
            </p>

            <div className="l-plan-action">
              <Link
                href="/signup"
                className="l-btn l-btn-primary l-btn-lg l-btn-block"
              >
                Start a project
                <IconChevronRightFillDuo18 size={15} />
              </Link>
            </div>

            <div className="l-plan-list">
              {creatorFeatures.map((feature) => (
                <p key={feature} className="l-plan-item">
                  <IconCheckFillDuo18
                    size={14}
                    style={{ color: "var(--ink4)" }}
                  />
                  {feature}
                </p>
              ))}
            </div>
          </article>

          <article className="l-plan l-plan-quiet">
            <div>
              <h3 className="l-plan-name">Team</h3>
              <p className="l-plan-for">For more creators and editors</p>
            </div>

            <div className="l-price-row">
              <span className="l-price">Planned</span>
            </div>
            <p className="l-plan-copy">
              Shared workspaces and flexible roles are being scoped.
            </p>

            <div className="l-plan-action">
              <Link href="/pricing" className="l-link l-link-quiet">
                Compare plans
                <IconChevronRightFillDuo18 size={14} />
              </Link>
            </div>

            <div className="l-plan-list">
              <p className="l-plan-item">More creators and editors</p>
              <p className="l-plan-item">Shared workspace, planned</p>
              <p className="l-plan-item">Flexible roles, planned</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
