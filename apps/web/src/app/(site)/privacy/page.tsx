import type { Metadata } from "next";
import Link from "next/link";
import {
  ContactCard,
  ContentShell,
  LegalSection,
  PageBand,
  PageHero,
} from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Handigo collects, uses, and protects personal information.",
};

export default function PrivacyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Privacy Policy"
        description="This policy explains what Handigo collects, why it is used, and the choices available to you. Effective September 20, 2026."
      />
      <ContentShell>
        <LegalSection title="Information we collect">
          <p>
            Account data includes your name, email, role, authentication
            provider, and account status. Profile data may include a phone
            number, address, technician biography, experience, service
            categories, availability, and verification documents.
          </p>
          <p>
            Job data includes service requests, approximate or precise job
            locations, bids, contracts, messages, attachments, ratings,
            completion records, disputes, and notifications. We also process
            technical logs needed for security and reliability.
          </p>
        </LegalSection>
        <LegalSection title="How we use information">
          <p>
            We use information to create and secure accounts, match requests
            with relevant technicians, operate messaging and job workflows,
            review verification submissions and disputes, send service
            communications, prevent abuse, and improve reliability.
          </p>
        </LegalSection>
        <LegalSection title="Location data">
          <p>
            Location helps show relevant nearby work and professionals. Job
            locations are shared only as needed to operate the marketplace.
            Avoid entering private location details in public descriptions.
          </p>
        </LegalSection>
        <LegalSection title="How information is shared">
          <p>
            Job participants see the information needed to evaluate and perform
            a job. Authorized admins can access records required for support,
            safety, verification, and dispute review. Service providers may
            process hosting, database, file, email, monitoring, authentication,
            geocoding, and push-notification data only for the functions
            described in this policy.
          </p>
          <p>
            Our{" "}
            <Link
              className="font-semibold text-primary underline underline-offset-4"
              href="/privacy/third-parties"
            >
              third-party services inventory
            </Link>{" "}
            identifies each external provider, the data sent, its purpose, and
            the platforms where it is used. We may disclose information when
            required by law, to protect users, or in connection with a business
            transfer.
          </p>
        </LegalSection>
        <LegalSection title="Retention and security">
          <p>
            We retain information while your account is active and as needed
            for service records, security, disputes, and legal obligations.
            Access controls, encrypted transport, expiring credentials, and
            monitoring reduce risk, but no internet service can promise
            absolute security.
          </p>
        </LegalSection>
        <LegalSection title="Your choices">
          <p>
            You can update account and profile information from your profile
            page. You may request access, correction, or deletion by contacting
            privacy@handigo.me. Some records may be retained when required for
            security, dispute handling, or law.
          </p>
        </LegalSection>
        <LegalSection title="Cookies and authentication">
          <p>
            Handigo uses essential cookies and local browser storage to
            maintain authentication and protect sessions. These technologies
            are required for signed-in features.
          </p>
        </LegalSection>
        <LegalSection title="Children and changes">
          <p>
            Handigo is intended for adults and is not directed to children
            under 18. We may update this policy and will change the effective
            date when material revisions are published.
          </p>
        </LegalSection>
      </ContentShell>
      <PageBand eyebrow="Contact" title="Ask us.">
        <ContactCard
          title="Privacy questions and requests"
          text="Send access, correction, and deletion requests, or any question about this policy."
          emails={[{ label: "Privacy", address: "privacy@handigo.me" }]}
        />
      </PageBand>
    </>
  );
}