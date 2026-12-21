"use client";

import { IMAGES, imageUrl } from "@/lib/landing-content";
import { ClipboardList, GitCompareArrows, Handshake } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import { Reveal } from "./reveal";
import { cn } from "@/lib/utils";

const WORDS = [
  { text: "Hire", color: "text-brand-ink" },
  { text: "in", color: "text-brand-ink" },
  { text: "3 steps", color: "text-primary" },
];

const STEPS = [
  {
    number: "01",
    icon: ClipboardList,
    title: "Describe the job",
    desc: "Add a few details and your location. Two minutes.",
  },
  {
    number: "02",
    icon: GitCompareArrows,
    title: "Compare real offers",
    desc: "Clear prices, ratings and availability from verified pros nearby.",
  },
  {
    number: "03",
    icon: Handshake,
    title: "Hire with confidence",
    desc: "Pick your fit. Messages and the accepted offer stay in one job record.",
  },
];

export function HowItWorksSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className={cn(
          "relative isolate w-full overflow-hidden bg-brand-paper pb-20 pt-4 sm:pb-28 sm:pt-6",
          "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-40 before:content-['']",
          "before:bg-brand-paper before:[mask-image:radial-gradient(ellipse_90%_100%_at_50%_100%,black_0%,transparent_78%)]",
        )}
      >
        <div className="relative z-20 px-3 sm:px-4">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            How Handigo works
          </p>
          <motion.h2
            id="how-it-works-heading"
            className="mt-3 flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display text-[10vw] font-extrabold leading-[.9] tracking-[-.04em]"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.4 }}
          >
            {WORDS.map((word, index) => (
              <span
                key={word.text}
                className="inline-block overflow-hidden pb-[.08em]"
              >
                <motion.span
                  className={`inline-block ${word.color}`}
                  variants={{
                    hidden: { y: "110%", opacity: 0 },
                    visible: {
                      y: "0%",
                      opacity: 1,
                      transition: {
                        duration: 0.9,
                        ease: [0.22, 1, 0.36, 1],
                        delay: index * 0.15,
                      },
                    },
                  }}
                >
                  {word.text}
                </motion.span>
              </span>
            ))}
          </motion.h2>
        </div>

        <div className="relative z-20 mx-auto mt-10 grid items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:gap-16 lg:px-8">
          {/* Arch image, echoes the hero dome */}
          <Reveal
            className={[
              "relative min-h-112 overflow-hidden rounded-t-full lg:min-h-full",
              "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-1/2 after:content-['']",
              "after:bg-linear-to-t after:from-brand-paper after:from-5% after:via-brand-paper/60 after:to-transparent",
            ].join(" ")}
          >
            <Image
              src={imageUrl(IMAGES.ladder.id, 1000)}
              alt={IMAGES.ladder.alt}
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-brand-ink/40" />
            <p className="absolute inset-x-8 bottom-8 z-20 text-center font-heading text-lg font-semibold text-brand-ink">
              Local pros, ready to quote.
            </p>
          </Reveal>

          {/* Steps as open rows, no cards */}
          <ol className="flex flex-col justify-center">
            {STEPS.map((step, index) => (
              <Reveal
                as="li"
                key={step.number}
                delay={index * 0.1}
                className="group grid grid-cols-[auto_1fr_auto] items-center gap-5 border-t border-border py-8 last:border-b sm:gap-8 sm:py-10"
              >
                <span className="min-w-[2.2ch] font-display text-6xl font-extrabold leading-none tracking-[-.04em] text-brand-ink/15 transition-colors duration-300 group-hover:text-primary sm:text-8xl">
                  {step.number}
                </span>
                <div>
                  <h3 className="font-heading text-2xl font-semibold sm:text-3xl">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-md leading-7 text-muted-foreground">
                    {step.desc}
                  </p>
                </div>
                <step.icon className="size-8 text-primary" aria-hidden="true" />
              </Reveal>
            ))}
          </ol>
        </div>
      </section>
    </MotionConfig>
  );
}
