import LandingFooter from "@/components/landing/LandingFooter";
import LandingNav from "@/components/landing/LandingNav";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="landing-shell">
      <a href="#main" className="l-skip">
        Skip to content
      </a>
      <LandingNav />
      <main id="main">{children}</main>
      <LandingFooter />
    </div>
  );
}
