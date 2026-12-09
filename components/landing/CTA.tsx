import Link from "next/link";
import { IconChevronRightFillDuo18 } from "./icons";

export default function CTA() {
  return (
    <section id="start" className="l-section scroll-mt-24">
      <div className="l-container">
        <div className="l-cta">
          <div className="l-cta-inner">
            <div className="l-cta-copy">
              <h2 className="l-cta-title">Send the next cut.</h2>
              <p className="l-cta-body">
                Keep the footage, the notes and the approval in one project, then
                publish from the creator&apos;s channel.
              </p>
            </div>
            <div className="l-cta-actions">
              <Link href="/signup" className="l-btn l-btn-primary l-btn-lg">
                Start a project
                <IconChevronRightFillDuo18 size={15} />
              </Link>
              <Link href="/pricing" className="l-link l-link-quiet">
                See pricing
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
