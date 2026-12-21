"use client";

import { Fragment, type ReactNode } from "react";
import { Mail } from "lucide-react";
import { MotionConfig } from "motion/react";

import { Heading, Reveal, type Word } from "@/components/site/motion";

// Last word of a title gets the accent color, same as "Stay prepared."
function toWords(title: string, lead: string, accent: string): Word[] {
  const parts = title.split(" ");
  return parts.map((text, index) => ({
    text,
    color: index === parts.length - 1 ? accent : lead,
  }));
}

export function PageHero({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <header
        aria-labelledby="page-heading"
        className="w-full overflow-hidden bg-brand-paper px-4 pb-12 pt-28 sm:px-6 sm:pb-16 sm:pt-36 lg:px-8"
      >
        <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
          {eyebrow}
        </p>
        <Heading
          id="page-heading"
          as="h1"
          words={toWords(title, "text-brand-ink", "text-primary")}
        />
        <p className="mt-8 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
          {description}
        </p>
      </header>
    </MotionConfig>
  );
}

// Starts the 01, 02, 03 counter used by LegalSection
export function ContentShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <main className="w-full overflow-hidden bg-brand-paper px-4 pb-20 sm:px-6 sm:pb-28 lg:px-8 [counter-reset:legal]">
        {children}
      </main>
    </MotionConfig>
  );
}

// An open, numbered row. No card, just rules, like the safety guidance list.
export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Reveal
      as="section"
      className="group grid grid-cols-[auto_1fr] gap-x-5 gap-y-4 border-t border-border py-8 [counter-increment:legal] last:border-b sm:gap-x-8 sm:py-10 lg:grid-cols-[auto_1fr_1.4fr]"
    >
      <span
        aria-hidden="true"
        className="min-w-[2.2ch] font-display text-5xl font-extrabold leading-none tracking-[-.04em] text-brand-ink/15 transition-colors duration-300 after:content-[counter(legal,decimal-leading-zero)] group-hover:text-primary sm:text-7xl"
      />
      <h2 className="font-heading text-2xl font-semibold sm:text-3xl">
        {title}
      </h2>
      <div className="col-span-2 max-w-3xl space-y-4 text-pretty leading-7 text-muted-foreground sm:text-lg sm:leading-8 lg:col-span-1">
        {children}
      </div>
    </Reveal>
  );
}

// Label and value pairs inside a row
export function Facts({
  items,
}: {
  items: { label: string; value: ReactNode }[];
}) {
  return (
    <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-[9rem_1fr] sm:gap-y-5">
      {items.map((item) => (
        <Fragment key={item.label}>
          <dt className="pt-1.5 text-xs font-bold uppercase tracking-[.16em] text-primary">
            {item.label}
          </dt>
          <dd className="mb-3 text-foreground sm:mb-0">{item.value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full bg-brand-lime px-3 py-1 text-sm font-semibold text-brand-ink">
      {children}
    </span>
  );
}

// Intro paragraph above the rows
export function Lead({ children }: { children: ReactNode }) {
  return (
    <Reveal className="max-w-3xl text-pretty pb-10 text-lg leading-8 text-muted-foreground">
      {children}
    </Reveal>
  );
}

// Closing ink band, same pattern as the safety "In danger?" section
export function PageBand({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="band-heading"
        className="w-full overflow-hidden bg-brand-ink px-4 pb-20 pt-14 text-white sm:px-6 sm:pb-28 sm:pt-20 lg:px-8"
      >
        <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
          {eyebrow}
        </p>
        <Heading
          id="band-heading"
          words={toWords(title, "text-white", "text-brand-lime")}
        />
        <Reveal className="mt-10">{children}</Reveal>
      </section>
    </MotionConfig>
  );
}

export function ContactCard({
  title,
  text,
  emails,
}: {
  title: string;
  text: string;
  emails: { label: string; address: string }[];
}) {
  return (
    <div className="grid gap-6 rounded-3xl bg-brand-lime p-6 text-brand-ink sm:p-8 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-ink text-brand-lime">
        <Mail className="size-7" aria-hidden="true" />
      </span>
      <div>
        <h2 className="font-heading text-2xl font-semibold sm:text-4xl">
          {title}
        </h2>
        <p className="mt-3 max-w-2xl text-pretty leading-7 text-brand-ink/80 sm:text-lg sm:leading-8">
          {text}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {emails.map((email) => (
            <a
              key={email.address}
              href={`mailto:${email.address}`}
              className="inline-flex items-center rounded-full bg-brand-ink px-5 py-3 text-sm font-semibold text-brand-lime transition-opacity hover:opacity-85"
            >
              {email.label}: {email.address}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
} 