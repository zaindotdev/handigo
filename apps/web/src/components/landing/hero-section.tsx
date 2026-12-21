"use client";

import { IMAGES, imageUrl } from "@/lib/landing-content";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";

const WORDS = [
  { text: "Find", color: "text-white" },
  { text: "Pros", color: "text-white" },
  { text: "Near", color: "text-brand-lime" },
];

export function HeroSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="hero-heading"
        className="flex min-h-screen w-full flex-col overflow-hidden bg-brand-ink"
      >
        <div className="relative z-10 px-3 pt-28 sm:px-4 sm:pt-36">
          <h1
            id="hero-heading"
            className="flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display text-[12.4vw] font-extrabold leading-none tracking-[-.04em]"
          >
            {WORDS.map((word, index) => (
              <span
                key={word.text}
                className="inline-block overflow-hidden pb-[.08em] pt-[.14em]"
              >
                <motion.span
                  className={`inline-block ${word.color}`}
                  initial={{ y: "110%", opacity: 0 }}
                  animate={{ y: "0%", opacity: 1 }}
                  transition={{
                    duration: 0.9,
                    ease: [0.22, 1, 0.36, 1],
                    delay: index * 0.15,
                  }}
                >
                  {word.text}
                </motion.span>
              </span>
            ))}
          </h1>
        </div>

        <motion.div
          initial={{ scale: 0.35, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{
            scale: { duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.35 },
            opacity: { duration: 0.4, ease: "easeOut", delay: 0.35 },
          }}
          style={{ transformOrigin: "50% 100%" }}
          className={[
            "relative mt-[-3vw] min-h-screen w-full flex-1",
            // Radial fade into the ink background (centered high so the bottom is left to the paper fade)
            "before:pointer-events-none before:absolute before:inset-0 before:z-10 before:content-['']",
            "before:bg-[radial-gradient(ellipse_at_50%_35%,transparent_40%,var(--color-brand-ink)_100%)]",
            // Rounded dome on top of the paper fade
            "after:pointer-events-none after:absolute after:-bottom-px after:left-1/2 after:z-30 after:content-['']",
            "after:h-[6%] after:w-[120%] after:-translate-x-1/2 after:rounded-t-full after:bg-brand-paper",
            "after:shadow-[0_-60px_80px_20px_var(--color-brand-paper)]",
          ].join(" ")}
        >
          <Image
            src={imageUrl(IMAGES.ladder.id, 2400)}
            alt={IMAGES.ladder.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />

          {/* Flat tint */}
          <div className="absolute inset-0 bg-brand-ink/40" />

          {/* Full-width paper fade: hides the dark corners and any hard edge */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-2/5 bg-linear-to-t from-brand-paper from-10% via-brand-paper/60 to-transparent"
          />
        </motion.div>
      </section>
    </MotionConfig>
  );
}
