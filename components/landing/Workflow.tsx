import { HueIcon, IconCheckFillDuo18, Icons } from "./icons";

export default function Workflow() {
  return (
    <section id="workflow" className="l-section scroll-mt-24">
      <div className="l-container">
        <div className="l-section-head">
          <h2 className="l-h2">One project, from footage to publish.</h2>
          <p className="l-body">
            The brief, every cut and the creator&apos;s decision stay together.
          </p>
        </div>

        <div className="l-flow">
          <article className="l-flow-step">
            <span className="l-flow-number">01</span>
            <div className="l-flow-copy">
              <h3>Bring the work together</h3>
              <p>
                Keep source footage, the brief, editor cuts and thumbnails in
                one project.
              </p>
            </div>
            <div className="l-flow-proof" aria-hidden="true">
              <span>
                <HueIcon icon={Icons.video} tone="blue" size={15} /> Source
                footage
              </span>
              <span>
                <HueIcon icon={Icons.film} tone="blue" size={15} /> Episode 08 ·
                v3.mp4
              </span>
              <span>
                <HueIcon icon={Icons.image} tone="blue" size={15} /> Thumbnail
              </span>
            </div>
          </article>

          <article className="l-flow-step">
            <span className="l-flow-number">02</span>
            <div className="l-flow-copy">
              <h3>Review the exact frame</h3>
              <p>
                Leave notes at the timestamp that needs work, beside the cut
                everyone sees.
              </p>
            </div>
            <div className="l-flow-proof l-flow-proof-note" aria-hidden="true">
              <span className="l-flow-time">02:14</span>
              <span>Give the opening shot a little more room.</span>
              <span className="l-flow-author">Alex · Creator</span>
            </div>
          </article>

          <article className="l-flow-step">
            <span className="l-flow-number">03</span>
            <div className="l-flow-copy">
              <h3>Approve, then publish</h3>
              <p>
                The creator approves the final cut and publishes from their
                connected YouTube account.
              </p>
            </div>
            <div
              className="l-flow-proof l-flow-proof-approval"
              aria-hidden="true"
            >
              <span>
                <IconCheckFillDuo18 size={15} /> Final cut approved
              </span>
              <span>Channel password never shared</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
