import type { ReactNode } from "react";

export type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

export default function LegalPage({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <div className="l-container l-document">
      <header className="l-document-head">
        <p className="l-document-eyebrow">{eyebrow}</p>
        <h1 className="l-h1">{title}</h1>
        <p className="l-body-lg">{intro}</p>
        <p className="l-document-date">Last updated 23 November 2026</p>
      </header>
      <div className="l-document-grid">
        <nav className="l-document-toc" aria-label={`${title} contents`}>
          <p>On this page</p>
          {sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
        </nav>
        <div className="l-document-content">
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="l-document-section">
              <h2>{section.title}</h2>
              {section.content}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
