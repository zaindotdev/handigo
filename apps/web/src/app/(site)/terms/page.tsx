import type { Metadata } from "next";
import {
  ContactCard,
  ContentShell,
  LegalSection,
  PageBand,
  PageHero,
} from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "The terms governing use of the Handigo marketplace.",
};

export default function TermsPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Terms and Conditions"
        description="These terms explain the rules for using Handigo as a customer, technician, or visitor. Effective September 13, 2026."
      />
      <ContentShell>
        <LegalSection title="Using Handigo">
          <p>
            You must be at least 18 years old and provide accurate account
            information. You are responsible for activity under your account
            and for keeping login credentials secure.
          </p>
          <p>
            We may suspend or deactivate accounts involved in fraud,
            harassment, unsafe conduct, repeated non-performance, or material
            violations of these terms.
          </p>
        </LegalSection>
        <LegalSection title="Marketplace role">
          <p>
            Handigo provides tools for customers and independent technicians to
            find each other, exchange offers, communicate, record an agreement,
            and track completion. Technicians are independent service providers
            and are not Handigo employees or agents.
          </p>
          <p>
            Handigo does not guarantee that a request will receive a bid, that
            a technician is suitable for every task, or that work will meet a
            participant’s expectations.
          </p>
        </LegalSection>
        <LegalSection title="Jobs, bids, and contracts">
          <p>
            Customers should describe the work accurately. Technicians should
            bid only when qualified and available. Accepting a bid creates a
            job record containing the scope, agreed amount, and participants.
          </p>
          <p>
            Changes to scope, price, materials, access, or timing should be
            recorded in the conversation. A technician requests completion and
            the customer confirms it after inspecting the work.
          </p>
        </LegalSection>
        <LegalSection title="Payments">
          <p>
            Handigo does not process, hold, guarantee, or refund payments.
            Customers and technicians arrange payment directly and are
            responsible for invoices, taxes, refunds, and compliance with
            applicable law. Never share card PINs, passwords, one-time codes,
            or bank login credentials.
          </p>
        </LegalSection>
        <LegalSection title="Verification and reviews">
          <p>
            Verification indicates that submitted information passed the checks
            performed at review time. It is not a warranty of identity,
            licensing, insurance, workmanship, or future conduct. Reviews must
            reflect a real Handigo job and may not contain threats, private
            data, or misleading claims.
          </p>
        </LegalSection>
        <LegalSection title="Disputes">
          <p>
            A job participant may open one dispute while a job is active or
            within seven days after recorded completion. Handigo may review the
            job record and information provided by both sides. An admin
            decision is an account and marketplace determination; it does not
            replace rights available under applicable law.
          </p>
        </LegalSection>
        <LegalSection title="Prohibited conduct">
          <p>
            You may not use Handigo to break the law, misrepresent
            qualifications, impersonate another person, scrape user data,
            distribute malware, evade account restrictions, harass others, or
            move unsafe or prohibited work through the platform.
          </p>
        </LegalSection>
        <LegalSection title="Content and availability">
          <p>
            You retain ownership of content you submit and grant Handigo
            permission to host and display it as needed to operate the service.
            The platform may occasionally be unavailable, and features may
            change as the service develops.
          </p>
        </LegalSection>
        <LegalSection title="Liability and governing law">
          <p>
            To the extent allowed by law, Handigo is not liable for indirect or
            consequential losses arising from interactions between marketplace
            participants. These terms are governed by the laws of Pakistan.
          </p>
        </LegalSection>
      </ContentShell>
      <PageBand eyebrow="Contact" title="Questions?">
        <ContactCard
          title="Questions about these terms"
          text="Write to us and we will point you to the right section or the right person."
          emails={[{ label: "Support", address: "support@handigo.me" }]}
        />
      </PageBand>
    </>
  );
}