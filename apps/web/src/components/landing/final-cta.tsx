"use client";

import { LinkButton } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import Link from "next/link";
import { Reveal } from "./reveal";

const WORDS = [
  { text: "Start", color: "text-white" },
  { text: "today.", color: "text-brand-lime" },
];

const SERVICES = [
  "Electrician",
  "Plumber",
  "AC repair",
  "Cleaning",
  "Painting",
  "Handyman",
];

export function FinalCtaSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="final-cta-heading"
        className="relative w-full overflow-hidden bg-brand-ink pb-16 pt-16 sm:pb-24 sm:pt-24"
      >
        <div className="px-3 sm:px-4">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
            Ready when you are
          </p>
          <motion.h2
            id="final-cta-heading"
            className="mt-3 flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display text-[12.4vw] font-extrabold leading-[.9] tracking-[-.04em]"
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

          <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_26rem] lg:gap-12">
            <Reveal className="flex flex-col justify-between gap-8">
              <div>
                <p className="max-w-2xl text-pretty font-heading text-2xl font-medium leading-snug tracking-[-.02em] text-white/80 sm:text-3xl">
                  Post a job, compare offers and hire a verified pro near you.
                </p>
                <ul className="mt-8 flex flex-wrap gap-2 sm:gap-3">
                  {SERVICES.map((name) => (
                    <li key={name}>
                      <Link
                        href={`/c/professionals?category=${encodeURIComponent(name)}`}
                        className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-5 text-sm font-medium text-white/80 transition-colors duration-150 hover:border-brand-lime hover:text-brand-lime"
                      >
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <LinkButton
                href="/register"
                variant="on-dark"
                size="lg"
                className="self-start"
              >
                Get started <ArrowUpRight aria-hidden="true" />
              </LinkButton>
            </Reveal>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}