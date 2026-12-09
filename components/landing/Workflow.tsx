import { HueIcon, IconCheckFillDuo18, Icons } from "./icons";

const check = <IconCheckFillDuo18 size={13} style={{ color: "var(--good)" }} />;

export default function Workflow() {
  return (
    <section id="workflow" className="l-section scroll-mt-24">
      <div className="l-container">
        <div className="l-section-head">
          <div className="l-section-head-copy">
            <h2 className="l-h2">Three steps, one project.</h2>
            <p className="l-body">
              The brief, each cut and every note stay in the same place from upload
              to approval.
            </p>
          </div>
        </div>

        <div className="l-flow">
          <article className="l-flow-step">
            <p className="l-step-kicker">
              <span className="l-mono">01</span>
              <HueIcon icon={Icons.folder} tone="blue" size={15} />
              Files
            </p>
            <h3 className="l-step-title">Everything starts in one project</h3>
            <p className="l-step-copy">
              The brief, source footage, current cut and thumbnail sit beside the
              work they describe.
            </p>
            <div className="l-well l-mini">
              <div className="l-mini-row">
                <HueIcon icon={Icons.video} tone="blue" size={14} />
                <span className="l-mini-row-strong">Source footage</span>
                <span className="l-mini-end l-mono">4 files</span>
              </div>
              <div className="l-mini-row">
                <HueIcon icon={Icons.film} tone="violet" size={14} />
                <span className="l-mini-row-strong">Editor cut</span>
                <span className="l-mini-end l-mono">08:42</span>
              </div>
              <div className="l-mini-row">
                <HueIcon icon={Icons.image} tone="pink" size={14} />
                <span className="l-mini-row-strong">Thumbnail</span>
                <span className="l-mini-end">{check}</span>
              </div>
            </div>
          </article>

          <article className="l-flow-step">
            <p className="l-step-kicker">
              <span className="l-mono">02</span>
              <HueIcon icon={Icons.note} tone="orange" size={15} />
              Review
            </p>
            <h3 className="l-step-title">Notes on the exact frame</h3>
            <p className="l-step-copy">
              Feedback lands at the timestamp that needs work, so nobody has to
              describe the moment on a call.
            </p>
            <div className="l-well l-mini">
              <div className="l-mini-row">
                <HueIcon icon={Icons.clock} tone="orange" size={14} />
                <span className="l-mini-row-strong">Creator note</span>
                <span className="l-mini-end l-mono" style={{ color: "var(--accent)" }}>
                  02:14
                </span>
              </div>
              <p className="l-mini-note">
                Give the opening shot a little more room.
              </p>
              <div className="l-mini-track" style={{ marginTop: 12 }} aria-hidden="true">
                <span className="l-mini-track-fill" />
                <span className="l-mini-mark" style={{ left: "24%" }} />
                <span
                  className="l-mini-mark l-mini-mark--accent"
                  style={{ left: "38%" }}
                />
              </div>
            </div>
          </article>

          <article className="l-flow-step">
            <p className="l-step-kicker">
              <span className="l-mono">03</span>
              <HueIcon icon={Icons.approve} tone="green" size={15} />
              Approval
            </p>
            <h3 className="l-step-title">The creator makes the call</h3>
            <p className="l-step-copy">
              Approve the cut, then publish from the connected YouTube account. No
              password changes hands.
            </p>
            <div className="l-well l-mini">
              <div className="l-mini-row">
                <HueIcon icon={Icons.approve} tone="green" size={14} />
                <span className="l-mini-row-strong">Final approval</span>
                <span className="l-mini-end">Creator</span>
              </div>
              <div className="l-mini-row">
                <HueIcon icon={Icons.publish} tone="blue" size={14} />
                <span className="l-mini-row-strong">YouTube account</span>
                <span className="l-mini-end">{check}</span>
              </div>
              <div className="l-mini-row">
                <HueIcon icon={Icons.lock} tone="violet" size={14} />
                <span className="l-mini-row-strong">Channel password</span>
                <span className="l-mini-end">Not needed</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
