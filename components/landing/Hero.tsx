import Link from "next/link";
import ProductPreview from "./ProductPreview";
import { IconChevronRightFillDuo18 } from "./icons";

export default function Hero() {
  return (
    <section id="top" className="l-hero">
      <div className="l-container">
        <div className="l-hero-copy">
          <h1 className="l-h1">
            Send the cut.
            <br />
            Keep the channel.
          </h1>
          <p className="l-body-lg l-hero-sub">
            Footage, timestamped notes and creator approval in one project. Publish
            to YouTube from the creator&apos;s own account.
          </p>
          <div className="l-hero-actions">
            <Link href="/signup" className="l-btn l-btn-primary l-btn-lg">
              Start a project
              <IconChevronRightFillDuo18 size={15} />
            </Link>
            <Link href="#workflow" className="l-link l-link-quiet">
              See the review flow
            </Link>
          </div>
          <p className="l-meta l-hero-meta">
            Five days free. No channel password.
          </p>
        </div>

        <figure className="l-hero-visual">
          <div aria-hidden="true">
            <ProductPreview />
          </div>
          <figcaption className="l-figcaption">
            Episode 08 in review: notes stay on the frame, and the creator approves
            before anything publishes.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
