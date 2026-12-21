"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { CheckCircle2, Handshake, MapPin, ShieldCheck } from "lucide-react";
import { motion, MotionConfig } from "motion/react";

import { IMAGES, imageUrl } from "@/lib/landing-content";

const EASE = [0.22, 1, 0.36, 1] as const;

// New photos for the platform section, straight from Unsplash
const unsplash = (photo: string, width: number) =>
  `https://images.unsplash.com/${photo}?auto=format&fit=crop&q=80&w=${width}`;

const PHOTOS = {
  electrician: {
    src: "photo-1682345262055-8f95f3c513ea",
    alt: "An electrician in work gloves holding wires during an installation",
  },
  handshake: {
    src: "photo-1638262052640-82e94d64664a",
    alt: "A customer and a technician shaking hands over a wooden table",
  },
} as const;

// `kind` picks the tile style, `span` controls the bento layout
const VALUES = [
  {
    icon: MapPin,
    title: "Local by design",
    text: "Customers find professionals who serve their area, while technicians choose work that fits their skills and schedule.",
    kind: "image",
    image: IMAGES.ladder,
    span: "sm:col-span-2 lg:row-span-2",
  },
  {
    icon: ShieldCheck,
    title: "Trust through context",
    text: "Profiles, verification, offers, job records, ratings, and dispute review make decisions easier to understand.",
    kind: "lime",
    span: "sm:col-span-2",
  },
  {
    icon: Handshake,
    title: "Clear agreements",
    text: "Every accepted offer creates a shared job record so the scope, agreed amount, and completion status stay visible.",
    kind: "glass",
    span: "",
  },
  {
    icon: CheckCircle2,
    title: "Useful, not noisy",
    text: "Handigo focuses on the steps needed to get a home-service job from request to confirmed completion.",
    kind: "image",
    image: IMAGES.drill,
    span: "",
  },
] as const;

type Word = { text: string; color: string };

// Same word-by-word reveal used by the landing page headings
function Heading({
  id,
  as: Tag = "h2",
  words,
  size = "text-[10vw]",
}: {
  id: string;
  as?: "h1" | "h2";
  words: Word[];
  size?: string;
}) {
  const MotionTag = motion[Tag];

  return (
    <MotionTag
      id={id}
      className={`mt-3 flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display font-extrabold leading-[.9] tracking-[-.04em] ${size}`}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.4 }}
    >
      {words.map((word, index) => (
        <span
          key={word.text}
          className="inline-block overflow-hidden pb-[.08em] pt-[.14em]"
        >
          <motion.span
            className={`inline-block ${word.color}`}
            variants={{
              hidden: { y: "110%", opacity: 0 },
              visible: {
                y: "0%",
                opacity: 1,
                transition: { duration: 0.9, ease: EASE, delay: index * 0.15 },
              },
            }}
          >
            {word.text}
          </motion.span>
        </span>
      ))}
    </MotionTag>
  );
}

function Reveal({
  children,
  className,
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "li";
}) {
  const MotionTag = motion[as];
  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, delay, ease: EASE }}
    >
      {children}
    </MotionTag>
  );
}

function Lift({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
    >
      {children}
    </motion.div>
  );
}

export function AboutView() {
  return (
    <MotionConfig reducedMotion="user">
      <main className="w-full overflow-hidden bg-brand-paper">
        {/* Intro */}
        <section
          aria-labelledby="about-heading"
          className="px-3 pb-16 pt-28 sm:px-4 sm:pb-24 sm:pt-36"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            About Handigo
          </p>
          <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <Heading
              id="about-heading"
              as="h1"
              words={[
                { text: "Clear", color: "text-brand-ink" },
                { text: "jobs.", color: "text-primary" },
              ]}
              size="text-[12vw] 2xl:w-auto 2xl:shrink-0"
            />
          </div>
          <p className="mt-8 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
            Handigo is a local services marketplace built to help customers
            describe a job, compare offers, and work with trusted technicians.
          </p>
        </section>

        {/* Values */}
        <section
          aria-labelledby="values-heading"
          className="bg-brand-ink pb-20 pt-14 text-white sm:pb-28 sm:pt-20"
        >
          <div className="px-3 sm:px-4">
            <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
              What we stand for
            </p>
            <Heading
              id="values-heading"
              words={[
                { text: "Our", color: "text-white" },
                { text: "values.", color: "text-brand-lime" },
              ]}
            />
          </div>

          <ul className="mx-auto mt-8 grid auto-rows-64 grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:auto-rows-60 lg:grid-cols-4 lg:gap-5 lg:px-8">
            {VALUES.map((value, index) => (
              <Reveal
                as="li"
                key={value.title}
                delay={(index % 3) * 0.08}
                className={value.span}
              >
                <Lift className="h-full">
                  {value.kind === "image" ? (
                    <div className="group relative h-full overflow-hidden rounded-3xl bg-brand-ink">
                      <Image
                        src={imageUrl(
                          value.image.id,
                          value.span ? 1200 : 800,
                        )}
                        alt={value.image.alt}
                        fill
                        sizes={
                          value.span
                            ? "(min-width: 1024px) 50vw, 100vw"
                            : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                        }
                        className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-brand-ink/90 via-brand-ink/30 to-brand-ink/10" />
                      <span className="absolute start-5 top-5 flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                        <value.icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                        <h2
                          className={`font-heading font-semibold text-white ${
                            value.span ? "text-3xl sm:text-4xl" : "text-xl"
                          }`}
                        >
                          {value.title}
                        </h2>
                        <p className="mt-2 max-w-sm text-sm leading-6 text-white/75">
                          {value.text}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`flex h-full flex-col justify-between rounded-3xl p-6 ${
                        value.kind === "lime"
                          ? "bg-brand-lime text-brand-ink"
                          : "border border-white/10 bg-white/[.06] text-white"
                      }`}
                    >
                      <value.icon
                        className={`size-8 ${
                          value.kind === "lime"
                            ? "text-brand-ink"
                            : "text-brand-lime"
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <h2
                          className={`font-heading font-semibold ${
                            value.kind === "lime"
                              ? "text-3xl sm:text-4xl"
                              : "text-xl"
                          }`}
                        >
                          {value.title}
                        </h2>
                        <p
                          className={`mt-2 max-w-sm text-sm leading-6 ${
                            value.kind === "lime"
                              ? "text-brand-ink/75"
                              : "text-white/60"
                          }`}
                        >
                          {value.text}
                        </p>
                      </div>
                    </div>
                  )}
                </Lift>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* What Handigo does */}
        <section
          aria-labelledby="does-heading"
          className="px-3 pb-20 pt-16 sm:px-4 sm:pb-28 sm:pt-24"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            The platform
          </p>
          <Heading
            id="does-heading"
            words={[
              { text: "What", color: "text-brand-ink" },
              { text: "Handigo", color: "text-brand-ink" },
              { text: "does.", color: "text-primary" },
            ]}
          />

          <div className="mx-auto mt-10 grid items-stretch gap-10 px-1 sm:px-2 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
            {/* Arch image fills the left column, same treatment as the safety page */}
            <Reveal
              className={[
                "relative min-h-112 overflow-hidden rounded-t-full lg:min-h-full",
                "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-1/2 after:content-['']",
                "after:bg-linear-to-t after:from-brand-paper after:from-5% after:via-brand-paper/60 after:to-transparent",
              ].join(" ")}
            >
              <Image
                src={unsplash(PHOTOS.electrician.src, 1000)}
                alt={PHOTOS.electrician.alt}
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-brand-ink/30" />
              <p className="absolute inset-x-8 bottom-8 z-20 text-center font-heading text-lg font-semibold text-brand-ink">
                Real professionals, real jobs.
              </p>
            </Reveal>

            <ol className="flex flex-col justify-center">
              {[
                "Customers post service requests with a budget, deadline, urgency, and job location. Eligible technicians can discover the request and send an offer.",
                "Once an offer is accepted, both sides can message, follow job progress, confirm completion, and ask an admin to review a dispute. After recorded completion, the customer can rate the assigned professional once.",
              ].map((text, index) => (
                <Reveal
                  as="li"
                  key={index}
                  delay={index * 0.1}
                  className="group grid grid-cols-[auto_1fr] items-start gap-5 border-t border-border py-8 sm:gap-8 sm:py-10"
                >
                  <span className="min-w-[2.2ch] font-display text-6xl font-extrabold leading-none tracking-[-.04em] text-brand-ink/15 transition-colors duration-300 group-hover:text-primary sm:text-8xl">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="text-pretty text-lg leading-8 text-foreground/80 sm:text-xl sm:leading-9">
                    {text}
                  </p>
                </Reveal>
              ))}

              {/* Payment note, called out */}
              <Reveal
                as="li"
                delay={0.2}
                className="rounded-3xl bg-brand-lime p-6 text-brand-ink sm:p-8"
              >
                <p className="font-heading text-xl font-semibold leading-snug sm:text-2xl">
                  Handigo does not process payment.
                </p>
                <p className="mt-3 max-w-xl text-pretty leading-7 text-brand-ink/80">
                  Customers and technicians agree on payment arrangements
                  directly and should never share sensitive financial
                  credentials in chat.
                </p>
              </Reveal>
            </ol>
          </div>

          {/* Wide photo banner closes the section */}
          <Reveal className="relative mx-auto mt-16 h-80 overflow-hidden rounded-3xl sm:h-112 lg:mt-24 lg:h-128">
            <Image
              src={unsplash(PHOTOS.handshake.src, 1800)}
              alt={PHOTOS.handshake.alt}
              fill
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-t from-brand-ink/90 via-brand-ink/40 to-brand-ink/10" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
              <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
                Request to completion
              </p>
              <p className="mt-3 max-w-2xl text-balance font-heading text-3xl font-semibold leading-tight text-white sm:text-5xl">
                One shared record, from the first offer to the final
                confirmation.
              </p>
            </div>
          </Reveal>
        </section>
      </main>
    </MotionConfig>
  );
}