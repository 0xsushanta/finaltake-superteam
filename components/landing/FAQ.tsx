"use client";

import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { IconChevronDownFillDuo18, IconChevronRightFillDuo18 } from "./icons";
import { landingFaqs, pricingFaqs } from "./faqs";

export default function FAQ({
  variant = "landing",
}: {
  variant?: "landing" | "pricing";
}) {
  const faqs = variant === "pricing" ? pricingFaqs : landingFaqs;
  return (
    <section id="faq" className="l-section scroll-mt-24">
      <div className="l-container l-faq">
        <div className="l-faq-aside">
          <h2 className="l-h2">Questions</h2>
          <p className="l-body">
            What the beta does today, and what is still being built.
          </p>
          <a
            href="https://github.com/0xsushanta/finaltake-superteam/issues"
            target="_blank"
            rel="noreferrer"
            className="l-link l-link-quiet l-faq-link"
          >
            Ask on GitHub
            <IconChevronRightFillDuo18 size={14} />
          </a>
        </div>

        <Accordion
          className="l-acc"
          aria-label={
            variant === "pricing" ? "Pricing questions" : "Product questions"
          }
          hiddenUntilFound
        >
          {faqs.map((faq) => (
            <AccordionItem
              key={faq.value}
              value={faq.value}
              className="l-acc-item"
            >
              <AccordionHeader>
                <AccordionTrigger className="l-acc-trigger">
                  {faq.question}
                  <IconChevronDownFillDuo18
                    size={16}
                    className="l-acc-chevron"
                  />
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel className="l-acc-panel">
                <p className="l-acc-answer">{faq.answer}</p>
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
