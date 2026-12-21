"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { AlertTriangle, BadgeCheck, FileText, LockKeyhole } from "lucide-react";
import { motion, MotionConfig } from "motion/react";

import { IMAGES, imageUrl } from "@/lib/landing-content";

const EASE = [0.22, 1, 0.36, 1] as const;

const GUIDANCE = [
  {
    number: "01",
    icon: BadgeCheck,
    title: "Check the profile",
    text: "Review verification status, service categories, experience, ratings, and the written bid before accepting.",
  },
  {
    number: "02",
    icon: FileText,
    title: "Keep the scope written",
    text: "Record materials, access, timing, price changes, and completion expectations in the Handigo conversation.",
  },
  {
    number: "03",
    icon: LockKeyhole,
    title: "Protect sensitive details",
    text: "Never share passwords, one-time codes, card PINs, bank logins, or unrelated identity documents.",
  },
  {
    number: "04",
    icon: AlertTriangle,
    title: "Act on warning signs",
    text: "Pause the job if there are threats, unsafe conditions, pressure to hide details, or work outside the agreed scope.",
  },
];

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

export function SafetyView() {
  return (
    <MotionConfig reducedMotion="user">
      <main className="w-full overflow-hidden bg-brand-paper">
        {/* Intro */}
        <section
          aria-labelledby="safety-heading"
          className="px-3 pb-12 pt-28 sm:px-4 sm:pb-16 sm:pt-36"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            Safety
          </p>
          <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <Heading
              id="safety-heading"
              as="h1"
              words={[
                { text: "Stay", color: "text-brand-ink" },
                { text: "prepared.", color: "text-primary" },
              ]}
              size="text-[12vw] 2xl:w-auto 2xl:shrink-0"
            />
          </div>
          <p className="mt-8 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
            A clear job record and careful communication help both customers
            and technicians work with confidence.
          </p>
        </section>

        {/* Guidance */}
        <section
          aria-label="Safety guidance"
          className="pb-20 sm:pb-28"
        >
          <div className="mx-auto grid items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:gap-16 lg:px-8">
            {/* Arch image, echoes the landing page */}
            <Reveal
              className={[
                "relative min-h-112 overflow-hidden rounded-t-full lg:min-h-full",
                "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-1/2 after:content-['']",
                "after:bg-linear-to-t after:from-brand-paper after:from-5% after:via-brand-paper/60 after:to-transparent",
              ].join(" ")}
            >
              <Image
                src={imageUrl(IMAGES.kitchen.id, 1000)}
                alt={IMAGES.kitchen.alt}
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-brand-ink/40" />
              <p className="absolute inset-x-8 bottom-8 z-20 text-center font-heading text-lg font-semibold text-brand-ink">
                A clear record protects everyone.
              </p>
            </Reveal>

            {/* Guidance as open rows, no cards */}
            <ol className="flex flex-col justify-center">
              {GUIDANCE.map(({ number, icon: Icon, title, text }, index) => (
                <Reveal
                  as="li"
                  key={number}
                  delay={index * 0.1}
                  className="group grid grid-cols-[auto_1fr_auto] items-center gap-5 border-t border-border py-8 last:border-b sm:gap-8 sm:py-10"
                >
                  <span className="min-w-[2.2ch] font-display text-6xl font-extrabold leading-none tracking-[-.04em] text-brand-ink/15 transition-colors duration-300 group-hover:text-primary sm:text-8xl">
                    {number}
                  </span>
                  <div>
                    <h2 className="font-heading text-2xl font-semibold sm:text-3xl">
                      {title}
                    </h2>
                    <p className="mt-2 max-w-md leading-7 text-muted-foreground">
                      {text}
                    </p>
                  </div>
                  <Icon className="size-8 text-primary" aria-hidden="true" />
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Emergency */}
        <section
          aria-labelledby="danger-heading"
          className="bg-brand-ink px-3 pb-20 pt-14 text-white sm:px-4 sm:pb-28 sm:pt-20"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
            Emergency
          </p>
          <Heading
            id="danger-heading"
            words={[
              { text: "In", color: "text-white" },
              { text: "danger?", color: "text-brand-lime" },
            ]}
          />

          <Reveal className="mt-10 grid gap-6 rounded-3xl bg-brand-lime p-6 text-brand-ink sm:p-8 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10">
            <span className="flex size-14 items-center justify-center rounded-full bg-brand-ink text-brand-lime">
              <AlertTriangle className="size-7" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-heading text-2xl font-semibold sm:text-4xl">
                If there is immediate danger
              </h2>
              <p className="mt-3 max-w-2xl text-pretty leading-7 text-brand-ink/80 sm:text-lg sm:leading-8">
                Leave the area when it is safe to do so and contact local
                emergency services. Platform support cannot replace emergency
                assistance.
              </p>
            </div>
          </Reveal>
        </section>
      </main>
    </MotionConfig>
  );
}