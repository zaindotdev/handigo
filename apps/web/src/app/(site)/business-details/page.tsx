import type { Metadata } from "next";
import {
  ContactCard,
  ContentShell,
  Facts,
  LegalSection,
  PageBand,
  PageHero,
} from "@/components/site/page-shell";

export const metadata: Metadata = { title: "Business Detail" };

export default function BusinessDetailsPage() {
  const legalName =
    process.env.NEXT_PUBLIC_BUSINESS_LEGAL_NAME || "Handigo (trading name)";
  const registration =
    process.env.NEXT_PUBLIC_BUSINESS_REGISTRATION_NUMBER || "Not yet published";
  const address =
    process.env.NEXT_PUBLIC_BUSINESS_REGISTERED_ADDRESS || "Not yet published";
  const incomplete =
    registration === "Not yet published" || address === "Not yet published";

  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Business details"
        description="The operator and official contact details for Handigo."
      />
      <ContentShell>
        <LegalSection title="Operator">
          <Facts
            items={[
              { label: "Legal or trading name", value: legalName },
              { label: "Registration number", value: registration },
              { label: "Registered address", value: address },
              { label: "Market and governing law", value: "Pakistan" },
            ]}
          />
        </LegalSection>
        {incomplete && (
          <LegalSection title="Release status">
            <p>
              The operator must configure the legal entity registration number
              and registered address before commercial release. Handigo does
              not invent or infer legal identity information.
            </p>
          </LegalSection>
        )}
      </ContentShell>
      <PageBand eyebrow="Contact" title="Reach us.">
        <ContactCard
          title="Official contact details"
          text="Pick the address that matches your question so it reaches the right person."
          emails={[
            { label: "Support", address: "support@handigo.me" },
            { label: "Privacy", address: "privacy@handigo.me" },
            { label: "Safety", address: "safety@handigo.me" },
          ]}
        />
      </PageBand>
    </>
  );
}