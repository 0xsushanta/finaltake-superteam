import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import CTA from "@/components/landing/CTA";
import FAQ from "@/components/landing/FAQ";
import ForTeams from "@/components/landing/ForTeams";
import Hero from "@/components/landing/Hero";
import LandingPricing from "@/components/landing/LandingPricing";
import PaymentStory from "@/components/landing/PaymentStory";
import Workflow from "@/components/landing/Workflow";

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/dashboard");

  return (
    <>
      <Hero />
      <Workflow />
      <PaymentStory />
      <ForTeams />
      <LandingPricing />
      <FAQ />
      <CTA />
    </>
  );
}
