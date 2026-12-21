"use client";

import { FAQS } from "@/lib/landing-content";
import { Plus } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { Reveal } from "./reveal";

const WORDS = [
  { text: "Got", color: "text-brand-ink" },
  { text: "questions?", color: "text-primary" },
];

export function FaqSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="w-full overflow-hidden bg-brand-paper pb-20 pt-4 sm:pb-28 sm:pt-6"
      >
        <div className="px-3 sm:px-4">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            FAQ
          </p>
          <div className="mt-3 flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <motion.h2
              id="faq-heading"
              className="flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display text-[10vw] font-extrabold leading-[.9] tracking-[-.04em] 2xl:w-auto 2xl:shrink-0"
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
            <p className="max-w-64 border-s-2 border-primary ps-4 font-heading text-lg font-medium leading-snug tracking-[-.01em] text-brand-ink/70 2xl:mb-4">
              Posting, offers and working with verified pros.
            </p>
          </div>
        </div>

        {/* Open rows, no cards. Shared `name` keeps only one row open at a time. */}
        <div className="mt-10 border-b border-border px-3 sm:px-4">
          {FAQS.map((faq, index) => (
            <Reveal key={faq.question} delay={index * 0.05}>
              <details
                name="faq"
                open={index === 0}
                className="group border-t border-border py-6 sm:py-8"
              >
                <summary className="flex cursor-pointer list-none items-center gap-5 sm:gap-8 [&::-webkit-details-marker]:hidden">
                  <span className="w-14 shrink-0 font-display text-3xl font-extrabold leading-none tracking-[-.04em] text-brand-ink/15 transition-colors duration-300 group-hover:text-primary group-open:text-primary sm:w-24 sm:text-5xl">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="flex-1 font-heading text-xl font-semibold sm:text-3xl">
                    {faq.question}
                  </h3>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none">
                    <Plus className="size-5" aria-hidden="true" />
                  </span>
                </summary>
              <p className="mt-5 ps-18 pe-0 text-pretty text-lg leading-8 text-muted-foreground sm:ps-32 sm:pe-18">
  {faq.answer}
</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>
    </MotionConfig>
  );
}