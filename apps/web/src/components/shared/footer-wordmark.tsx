"use client";

import { motion, useReducedMotion } from "motion/react";

/* Solid at the top, fading to nothing at the bottom edge */
const FADE_MASK =
  "linear-gradient(to bottom, #000 20%, rgba(0,0,0,.55) 55%, transparent 95%)";

/*
 * A thin, hard-edged strip of light tilted at 105deg.
 * The gradient is 300% of the text width, so 3.5% of it is only about
 * 10% of the word. Low opacity keeps it a subtle sheen, not a white flash.
 */
const SHINE =
  "linear-gradient(105deg, transparent 0%, transparent 48.25%, rgba(255,255,255,.3) 48.25%, rgba(255,255,255,.3) 51.75%, transparent 51.75%, transparent 100%)";

const TEXT_CLASS =
  "whitespace-nowrap font-display text-[24vw] font-extrabold leading-[.78] tracking-[-.05em]";

export function FooterWordmark() {
  const reduce = useReducedMotion();

  return (
    <div
      aria-hidden
      className="mt-10 select-none overflow-hidden px-3 sm:px-4"
      style={{ maskImage: FADE_MASK, WebkitMaskImage: FADE_MASK }}
    >
      <motion.div
        className="relative"
        initial={reduce ? false : { opacity: 0, y: 60 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Base wordmark: solid color */}
        <p className={`mb-1 text-foreground ${TEXT_CLASS}`}>
          Handigo<span className="text-brand-lime">.</span>
        </p>

        {/* Shine layer: same text, painted only by the moving strip */}
        {!reduce && (
          <motion.p
            className={`pointer-events-none absolute top-[-0.05em] left-0 bg-clip-text pb-[.2em] pt-[.05em] text-transparent ${TEXT_CLASS}`}
            style={{
              backgroundImage: SHINE,
              backgroundSize: "300% 100%",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "100% 0%",
            }}
            animate={{ backgroundPosition: ["100% 0%", "0% 0%"] }}
            transition={{
              duration: 8,
              ease: "easeInOut",
              repeat: Infinity,
              repeatDelay: 2.4,
            }}
          >
            Handigo.
          </motion.p>
        )}
      </motion.div>
    </div>
  );
}