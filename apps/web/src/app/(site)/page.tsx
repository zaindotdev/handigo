import type { Metadata } from "next";
import { FaqSection } from "@/components/landing/faq-section";
import { FinalCtaSection } from "@/components/landing/final-cta";
import { HeroSection } from "@/components/landing/hero-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { MarketplaceSection } from "@/components/landing/marketplace-section";
import { ProsSection } from "@/components/landing/pro-section";
import { ServicesSection } from "@/components/landing/service-section";
import { FAQS, IMAGES, imageUrl } from "@/lib/landing-content";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const TITLE = "Handigo | Hire Verified Electricians, Plumbers & Home Service Pros";
const DESCRIPTION =
  "Post your home repair or cleaning job and compare clear offers from identity verified local electricians, plumbers, AC technicians, cleaners and painters. Hire with confidence on Handigo.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "home services",
    "hire electrician",
    "hire plumber",
    "AC repair",
    "home cleaning",
    "painter near me",
    "handyman",
    "verified professionals",
    "Handigo",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Handigo",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_PK",
    images: [
      { url: imageUrl(IMAGES.faucet.id, 1200), width: 1200, height: 800, alt: IMAGES.faucet.alt },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [imageUrl(IMAGES.faucet.id, 1200)],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Handigo",
      url: SITE_URL,
      description: DESCRIPTION,
    },
    {
      "@type": "WebSite",
      name: "Handigo",
      url: SITE_URL,
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ],
};

export default function Home() {
  return (
    <main className="bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HeroSection />
      <HowItWorksSection />
      <ServicesSection />
      <MarketplaceSection />
      <ProsSection />
      <FaqSection />
      <FinalCtaSection />
    </main>
  );
}
