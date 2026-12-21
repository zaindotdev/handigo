import type { Metadata } from "next";
import {
  ContactCard,
  ContentShell,
  Facts,
  LegalSection,
  PageBand,
  PageHero,
  Pill,
} from "@/components/site/page-shell";

export const metadata: Metadata = { title: "Cookie Policy" };

const cookies = [
  {
    name: "refreshToken",
    setBy: "Handigo API",
    purpose: "Renews an authenticated session securely",
    duration: "Session / token lifetime",
    category: "Essential",
  },
  {
    name: "oauthState",
    setBy: "Handigo API",
    purpose:
      "Protects Google, Facebook, and Apple sign-in from request forgery",
    duration: "Up to 10 minutes",
    category: "Essential",
  },
];

export default function CookiePolicyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Cookie policy"
        description="A concrete inventory of the browser cookies Handigo uses. Effective September 20, 2026."
      />
      <ContentShell>
        {cookies.map((cookie) => (
          <LegalSection key={cookie.name} title={cookie.name}>
            <Facts
              items={[
                { label: "Set by", value: cookie.setBy },
                { label: "Purpose", value: cookie.purpose },
                { label: "Duration", value: cookie.duration },
                { label: "Category", value: <Pill>{cookie.category}</Pill> },
              ]}
            />
          </LegalSection>
        ))}
        <LegalSection title="Your choices">
          <p>
            These cookies are required to sign in securely and are not used for
            advertising or cross-site tracking. Blocking them may prevent
            account features from working. Signing out invalidates the refresh
            session and clears the applicable authentication cookie.
          </p>
        </LegalSection>
        <LegalSection title="Other storage and changes">
          <p>
            The website keeps the short-lived access token and account role in
            browser storage. The mobile app uses encrypted device storage for
            session credentials rather than browser cookies. If Handigo
            introduces optional analytics or advertising technology, this
            inventory and the consent controls will be updated before that
            technology is enabled.
          </p>
        </LegalSection>
      </ContentShell>
      <PageBand eyebrow="Contact" title="Ask us.">
        <ContactCard
          title="Cookie and privacy questions"
          text="We answer questions about the cookies and storage listed on this page."
          emails={[{ label: "Privacy", address: "privacy@handigo.me" }]}
        />
      </PageBand>
    </>
  );
}