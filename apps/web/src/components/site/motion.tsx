"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

export const EASE = [0.22, 1, 0.36, 1] as const;

export type Word = { text: string; color: string };

// Same word-by-word reveal as the safety page, but it wraps for long titles
export function Heading({
  id,
  as: Tag = "h2",
  words,
  size = "text-[clamp(3rem,11vw,9rem)]",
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
      className={`mt-3 flex w-full flex-wrap justify-start gap-x-[.25em] text-left font-display font-extrabold leading-[.9] tracking-[-.04em] ${size}`}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.4 }}
    >
      {words.map((word, index) => (
        <span
          key={`${word.text}-${index}`}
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

export function Reveal({
  children,
  className,
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "li" | "section";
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
