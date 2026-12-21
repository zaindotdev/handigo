import type { Metadata } from "next";
import {
  ContactCard,
  ContentShell,
  LegalSection,
  PageBand,
  PageHero,
} from "@/components/site/page-shell";

export const metadata: Metadata = { title: "Refund Policy" };

export default function RefundPolicyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Refund policy"
        description="How cancellations, refunds, and payment disputes work when you arrange a service through Handigo. Effective September 20, 2026."
      />
      <ContentShell>
        <LegalSection title="Handigo does not process payments">
          <p>
            Handigo does not collect, hold, transfer, or refund money for
            service jobs. Customers and independent professionals arrange
            payment directly with each other.
          </p>
        </LegalSection>
        <LegalSection title="Refunds between customers and professionals">
          <p>
            Any deposit, cancellation charge, refund, or price adjustment must
            be agreed directly between the customer and professional. Record
            changes to scope, timing, price, and refund terms in the Handigo
            conversation so both parties have the same written record.
          </p>
        </LegalSection>
        <LegalSection title="Cancellations and disputes">
          <p>
            Cancelling a request or job in Handigo does not automatically
            reverse a payment made outside Handigo. A job participant may use
            the dispute flow for a marketplace record review, but Handigo
            cannot order a bank, wallet provider, customer, or professional to
            return funds.
          </p>
        </LegalSection>
        <LegalSection title="Payment-provider remedies">
          <p>
            If you paid through a bank, card issuer, or digital wallet, use
            that provider’s dispute process where appropriate. Do not share
            card PINs, one-time codes, passwords, or bank login details in
            Handigo.
          </p>
        </LegalSection>
      </ContentShell>
      <PageBand eyebrow="Contact" title="Need help?">
        <ContactCard
          title="Questions about this policy"
          text="Include the job reference, but do not email financial credentials."
          emails={[{ label: "Support", address: "support@handigo.me" }]}
        />
      </PageBand>
    </>
  );
}