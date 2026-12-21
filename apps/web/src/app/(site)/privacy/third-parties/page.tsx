import type { Metadata } from "next";
import {
  ContactCard,
  ContentShell,
  Facts,
  Lead,
  LegalSection,
  PageBand,
  PageHero,
} from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Third-party services",
  description: "The external services Handigo uses and the data they process.",
};

const providers = [
  {
    provider: "Apple",
    use: "Sign in with Apple and Apple Push Notification service",
    data: "Apple account identifier, verified or relay email, name on first authorization, signed identity token, and notification token/content.",
    surfaces: "iOS, Android, web authentication, and iOS push delivery",
  },
  {
    provider: "Google",
    use: "Google sign-in, address geocoding, and Firebase Cloud Messaging",
    data: "Google account identifier, verified email/name; address or coordinates submitted for geocoding; Android notification token/content.",
    surfaces: "Web authentication, backend geocoding, Android push delivery",
  },
  {
    provider: "Meta",
    use: "Facebook sign-in",
    data: "Facebook account identifier, email, and public profile name approved during sign-in.",
    surfaces: "Web authentication",
  },
  {
    provider: "Expo",
    use: "Mobile build/runtime services and push-notification relay",
    data: "Expo project/device push token, notification title/body, notification identifier, and build diagnostics supplied through Expo tooling.",
    surfaces: "iOS and Android",
  },
  {
    provider: "Cloudinary",
    use: "User-uploaded file and image storage",
    data: "Profile images, verification documents, message attachments, file metadata, and generated asset identifiers/URLs.",
    surfaces: "Backend uploads used by web and mobile",
  },
  {
    provider: "Resend",
    use: "Transactional email delivery",
    data: "Recipient email address and the contents of verification, password-reset, and service emails.",
    surfaces: "Backend email worker",
  },
  {
    provider: "Sentry",
    use: "Production error and performance monitoring when configured",
    data: "Error stack traces, route and request metadata, browser/device details, release information, and performance spans. Handigo does not intentionally attach message bodies, passwords, or authentication tokens.",
    surfaces: "Web, edge, and HTTP server",
  },
] as const;

export default function ThirdPartiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Privacy"
        title="Third-party services"
        description="A practical inventory of external services used to operate Handigo. Last reviewed September 20, 2026."
      />
      <ContentShell>
        <Lead>
          Handigo sends only the information needed for each function. OAuth
          access and identity tokens are handled during authentication;
          provider account identifiers are retained so the login remains
          linked. Infrastructure libraries that do not receive Handigo data are
          excluded from this processor list.
        </Lead>
        {providers.map((item) => (
          <LegalSection key={item.provider} title={item.provider}>
            <Facts
              items={[
                { label: "Purpose", value: item.use },
                { label: "Data disclosed", value: item.data },
                { label: "Used by", value: item.surfaces },
              ]}
            />
          </LegalSection>
        ))}
        <LegalSection title="Review controls">
          <p>
            A provider must be reviewed before it is added or materially
            expanded. The review covers necessity, data fields, retention,
            authentication or secret handling, user disclosure, deletion,
            platform permissions, and a documented owner. This inventory is
            reviewed for every release that changes an SDK or external data
            flow and at least every six months.
          </p>
        </LegalSection>
      </ContentShell>
      <PageBand eyebrow="Contact" title="Ask us.">
        <ContactCard
          title="Questions about a provider"
          text="Tell us which service you are asking about and what you would like to know."
          emails={[{ label: "Privacy", address: "privacy@handigo.me" }]}
        />
      </PageBand>
    </>
  );
}