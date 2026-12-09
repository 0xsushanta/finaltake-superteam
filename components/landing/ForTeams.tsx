import Link from "next/link";
import { IconChevronRightFillDuo18 } from "./icons";

export default function ForTeams() {
  return (
    <section id="teams" className="l-section scroll-mt-24">
      <div className="l-container">
        <div className="l-section-head">
          <div className="l-section-head-copy">
            <h2 className="l-h2">
              The creator keeps the channel. The editor gets the context.
            </h2>
            <p className="l-body">
              Two roles, one project. Each side sees what it needs without passing
              around a password.
            </p>
          </div>
        </div>

        <div className="l-teams">
          <article className="l-team">
            <h3 className="l-team-title">Creators approve what publishes.</h3>
            <p className="l-team-copy">
              Review the cut, leave notes at the frames that matter, and approve
              before anything goes live.
            </p>
            <div className="l-facts">
              <div className="l-fact">
                <span className="l-fact-label">Final approval</span>
                <span className="l-fact-value">You decide</span>
              </div>
              <div className="l-fact">
                <span className="l-fact-label">YouTube account</span>
                <span className="l-fact-value">Connected once</span>
              </div>
              <div className="l-fact">
                <span className="l-fact-label">Password sharing</span>
                <span className="l-fact-value">Not needed</span>
              </div>
            </div>
            <Link href="#workflow" className="l-link l-link-quiet l-team-link">
              See the review flow
              <IconChevronRightFillDuo18 size={14} />
            </Link>
          </article>

          <article className="l-team">
            <h3 className="l-team-title">Editors work from one project.</h3>
            <p className="l-team-copy">
              Open the brief and files, upload a cut for review, and work through
              feedback beside the moment it refers to.
            </p>
            <div className="l-facts">
              <div className="l-fact">
                <span className="l-fact-label">Project brief</span>
                <span className="l-fact-value">Shared</span>
              </div>
              <div className="l-fact">
                <span className="l-fact-label">Latest cut</span>
                <span className="l-fact-value">Ready for review</span>
              </div>
              <div className="l-fact">
                <span className="l-fact-label">Timestamped notes</span>
                <span className="l-fact-value">Clear next steps</span>
              </div>
            </div>
            <Link href="/signup" className="l-link l-link-quiet l-team-link">
              Start a project
              <IconChevronRightFillDuo18 size={14} />
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
