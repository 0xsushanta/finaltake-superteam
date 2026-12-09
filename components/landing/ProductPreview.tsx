import { HueIcon, Icons } from "./icons";
import Brand from "@/components/Brand";

export default function ProductPreview() {
  return (
    <div className="l-workspace">
      <div className="l-ws-bar">
        <div className="l-ws-id">
          <Brand />
          <span className="l-ws-path">/ Projects / Episode 08</span>
        </div>
        <span className="l-pill l-pill-warn">In review</span>
      </div>
      <div className="l-preview-grid">
        <div className="l-preview-main">
          <div className="l-preview-heading">
            <div>
              <h2>Episode 08</h2>
              <p>Creator: Alex · Editor: Maya</p>
            </div>
            <span className="l-pill">Final cut</span>
          </div>
          <div className="l-preview-section">
            <h3>Source footage</h3>
            <div className="l-preview-file">
              <HueIcon icon={Icons.video} tone="blue" size={15} />
              <span>Opening shots.mp4</span>
              <small>1.2 GB</small>
            </div>
            <div className="l-preview-file">
              <HueIcon icon={Icons.video} tone="blue" size={15} />
              <span>Interview.mov</span>
              <small>840 MB</small>
            </div>
          </div>
          <div className="l-preview-section">
            <h3>Editor cuts</h3>
            <div className="l-preview-file">
              <HueIcon icon={Icons.film} tone="violet" size={15} />
              <span>Episode 08 · v3.mp4</span>
              <small>08:42</small>
            </div>
          </div>
          <div className="l-preview-status">
            <HueIcon icon={Icons.approve} tone="green" size={16} />
            <span>The creator approves before publishing.</span>
          </div>
        </div>
        <div className="l-preview-side">
          <h3>Review notes</h3>
          <div className="l-preview-note">
            <span>02:14</span>
            <p>Give the opening shot a little more room.</p>
            <small>Alex · Creator</small>
          </div>
          <div className="l-preview-note">
            <span>05:17</span>
            <p>The transition works well here.</p>
            <small>Alex · Creator</small>
          </div>
          <p className="l-preview-side-foot">
            Notes stay with the project and the cut.
          </p>
        </div>
      </div>
    </div>
  );
}
