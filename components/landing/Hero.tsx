import Link from "next/link";
import Image from "next/image";
import Brand from "../Brand";
import ProductPreview from "./ProductPreview";
import { IconChevronRightFillDuo18 } from "./icons";
import { paymentIntegrations } from "./payment-integrations";

export default function Hero() {
  return (
    <section id="top" className="l-hero">
      <div className="l-container">
        <div className="l-hero-copy">
          <div className="l-hero-platform">
            <Brand />
            <span className="l-hero-platform-divider" aria-hidden="true" />
            <span className="l-hero-platform-network">
              <Image src="/solana-logomark.png" alt="" width={28} height={25} />
              Solana
            </span>
          </div>
          <h1 className="l-h1">
            Send the cut.
            <br />
            Keep the channel.
          </h1>
          <p className="l-body-lg l-hero-sub">
            Share footage, review each frame and approve the final cut in one
            project. Publish to YouTube from the creator&apos;s own account.
          </p>
          <div className="l-hero-actions">
            <Link href="/signup" className="l-btn l-btn-primary l-btn-lg">
              Start a project
              <IconChevronRightFillDuo18 size={15} />
            </Link>
            <Link href="#workflow" className="l-link l-link-quiet">
              Explore the workflow
            </Link>
          </div>
          <p className="l-meta l-hero-meta">
            Five days free. No channel password.
          </p>
        </div>

        <div className="l-built-with">
          <span>Built with</span>
          <ul>
            {paymentIntegrations.map((service) => (
              <li key={service.name}>
                <span className="l-built-with-mark">
                  {service.lockup ? (
                    <Image
                      src={service.lockup}
                      alt={service.name}
                      width={service.lockupWidth}
                      height={service.lockupHeight}
                    />
                  ) : (
                    <>
                      <Image
                        src={service.symbol}
                        alt=""
                        width={28}
                        height={25}
                      />
                      <span>{service.name}</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <figure className="l-hero-visual">
          <div aria-hidden="true">
            <ProductPreview />
          </div>
          <figcaption className="l-figcaption">
            Episode 08 in review. Notes stay on the frame until the creator
            approves.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
