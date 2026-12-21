import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";

import { Reveal } from "@/components/site/motion";
import {
  ContactCard,
  ContentShell,
  PageBand,
  PageHero,
} from "@/components/site/page-shell";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Answers to common questions about using Handigo.",
};

const PHOTO =
  "https://images.unsplash.com/photo-1758101755915-462eddc23f57?auto=format&fit=crop&q=80&w=1000";

const faqs = [
  [
    "How do I hire a technician?",
    "Create a customer account, post a detailed service request, compare bids, and accept the offer that fits your needs. Accepting a bid creates the job contract and conversation.",
  ],
  [
    "Does Handigo collect payment?",
    "No. Handigo does not process or hold payments. Agree on timing and method directly with the other participant, and keep a written record of the agreement.",
  ],
  [
    "How is a job completed?",
    "The assigned technician requests completion. The customer checks the work and either confirms completion or sends it back for more work.",
  ],
  [
    "How do disputes work?",
    "A customer or assigned technician can open one dispute for an active job, or within seven days after completion. An admin reviews it and records a final decision visible to both participants.",
  ],
  [
    "How do I become a verified technician?",
    "Complete your technician profile and submit the requested documents. An admin can approve the submission or explain what needs to be corrected.",
  ],
  [
    "What should never be shared in chat?",
    "Do not share passwords, one-time codes, card details, bank login information, or copies of documents unrelated to the job.",
  ],
];

export default function HelpPage() {
  return (
    <>
      <PageHero
        eyebrow="Help center"
        title="Get answers."
        description="Answers for getting work done safely. Start with the common questions below. If the issue is specific to your account or a job, contact support."
      />

      <ContentShell>
        <div className="grid items-stretch gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
          {/* Arch image, echoes the safety page */}
          <Reveal
            className={[
              "relative min-h-112 overflow-hidden rounded-t-full lg:min-h-full",
              "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-1/2 after:content-['']",
              "after:bg-linear-to-t after:from-brand-paper after:from-5% after:via-brand-paper/60 after:to-transparent",
            ].join(" ")}
          >
            <Image
              src={PHOTO}
              alt="An electrician testing wiring inside a control panel"
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-brand-ink/30" />
            <p className="absolute inset-x-8 bottom-8 z-20 text-center font-heading text-lg font-semibold text-brand-ink">
              Answers before you need them.
            </p>
          </Reveal>

          {/* Questions as open rows. Native details keeps it accessible and works without JS. */}
          <ol className="flex flex-col justify-center">
            {faqs.map(([question, answer], index) => (
              <Reveal
                as="li"
                key={question}
                delay={Math.min(index, 4) * 0.06}
                className="border-t border-border [counter-increment:legal] last:border-b"
              >
                <details className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-5 py-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:gap-8 sm:py-10 [&::-webkit-details-marker]:hidden">
                    <span
                      aria-hidden="true"
                      className="w-16 shrink-0 font-display text-5xl font-extrabold leading-none tracking-[-.04em] text-brand-ink/15 transition-colors duration-300 after:content-[counter(legal,decimal-leading-zero)] group-hover:text-primary group-open:text-primary sm:w-28 sm:text-7xl"
                    />
                    <h2 className="flex-1 font-heading text-xl font-semibold sm:text-3xl">
                      {question}
                    </h2>
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-ink text-brand-lime transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none"
                    >
                      <Plus className="size-5" />
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-8 pl-21 text-pretty leading-7 text-muted-foreground sm:pb-10 sm:pl-36 sm:text-lg sm:leading-8">
                    {answer}
                  </p>
                </details>
              </Reveal>
            ))}
          </ol>
        </div>
      </ContentShell>

      <PageBand eyebrow="Still stuck?" title="Talk to us.">
        <ContactCard
          title="Questions about your account or a job"
          text="Include the email on your account and the job or dispute ID so we can find it quickly. Never send passwords or financial credentials."
          emails={[{ label: "Support", address: "support@handigo.me" }]}
        />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/contact"
            className="inline-flex h-12 items-center rounded-full bg-brand-lime px-6 text-sm font-semibold text-brand-ink transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-lime focus-visible:ring-offset-2 focus-visible:ring-offset-brand-ink"
          >
            Open the contact form
          </Link>
          <Link
            href="/safety"
            className="inline-flex h-12 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-lime focus-visible:ring-offset-2 focus-visible:ring-offset-brand-ink"
          >
            Read safety guidance
          </Link>
        </div>
      </PageBand>
    </>
  );
}