"use client";

import Link from "next/link";
import Brand from "@/components/Brand";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import {
  IconChevronRightFillDuo18,
  IconOrderedListFillDuo18,
  IconXmarkFillDuo18,
} from "./icons";

const links = [
  { href: "/#workflow", label: "Workflow" },
  { href: "/#payments", label: "Payments" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

export default function LandingNav() {
  return (
    <header className="l-nav">
      <div className="l-nav-inner">
        <Link href="/" className="l-brand" aria-label="Finaltake home">
          <Brand />
        </Link>

        <nav className="l-navlinks" aria-label="Main">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="l-navlink">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="l-nav-actions">
          <Link href="/login" className="l-signin">
            Sign in
          </Link>
          <Link href="/signup" className="l-btn l-btn-primary l-nav-cta">
            Start a project
          </Link>

          <Dialog>
            <DialogTrigger className="l-menu-btn" aria-label="Open menu">
              <IconOrderedListFillDuo18 size={18} />
            </DialogTrigger>
            <DialogBackdrop className="l-backdrop" />
            <DialogContent className="l-menu">
              <div className="l-menu-head">
                <DialogTitle className="l-menu-title">Menu</DialogTitle>
                <DialogClose className="l-menu-close" aria-label="Close menu">
                  <IconXmarkFillDuo18 size={18} />
                </DialogClose>
              </div>

              <nav className="l-menu-links" aria-label="Mobile">
                {links.map((link) => (
                  <DialogClose
                    key={link.href}
                    render={<Link href={link.href} />}
                    className="l-menu-link"
                  >
                    {link.label}
                    <IconChevronRightFillDuo18 size={16} />
                  </DialogClose>
                ))}
              </nav>

              <div className="l-menu-actions">
                <DialogClose
                  render={<Link href="/login" />}
                  className="l-btn l-btn-ghost l-btn-lg l-btn-block"
                >
                  Sign in
                </DialogClose>
                <DialogClose
                  render={<Link href="/signup" />}
                  className="l-btn l-btn-primary l-btn-lg l-btn-block"
                >
                  Start a project
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
