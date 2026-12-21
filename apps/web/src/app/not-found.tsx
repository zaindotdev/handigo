"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";

import { LinkButton } from "@/components/ui/button";

// `accent` is the index of the character shown in lime
const WORDS = [
  { text: "404", accent: 1 },
  { text: "Lost?", accent: 4 },
  { text: "Oops.", accent: 4 },
];

const HOLD = 1.6; // seconds a word stays readable
const MORPH = 1.2; // seconds the morph takes

const LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Help center", href: "/help" },
  { label: "Contact", href: "/contact" },
];

// Amount is how visible a layer should be, from 0 to 1.
// The blur falls off fast, so letters look like they melt into each other.
function applyAmount(el: HTMLElement, amount: number) {
  if (amount <= 0) {
    el.style.opacity = "0";
    el.style.filter = "none";
    return;
  }
  const blur = Math.min(8 / amount - 8, 100);
  el.style.filter = blur > 0.05 ? `blur(${blur}px)` : "none";
  el.style.opacity = String(Math.pow(amount, 0.4));
}
function MorphingWord() {
  const reduce = useReducedMotion();
  const layers = useRef<Array<HTMLSpanElement | null>>([]);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;

    let raf = 0;
    let current = 0;
    let start = performance.now();
    let resting = false;

    // The threshold filter is what roughens the edges, so it only runs mid-morph
    const setFilter = (on: boolean) => {
      if (stage.current) {
        stage.current.style.filter = on ? "url(#morph-threshold)" : "none";
      }
    };

    const apply = (f: number) => {
      const next = (current + 1) % WORDS.length;
      layers.current.forEach((el, i) => {
        if (!el) return;
        if (i === current) applyAmount(el, 1 - f);
        else if (i === next) applyAmount(el, f);
        else {
          el.style.opacity = "0";
          el.style.filter = "none";
        }
      });
    };

    const tick = (now: number) => {
      const t = (now - start) / 1000;

      if (t < HOLD) {
        if (!resting) {
          setFilter(false);
          apply(0);
          resting = true;
        }
      } else {
        resting = false;
        const f = Math.min((t - HOLD) / MORPH, 1);

        if (f >= 1) {
          setFilter(false);
          apply(1);
          current = (current + 1) % WORDS.length;
          start = now;
        } else {
          setFilter(true);
          apply(f);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute size-0">
        <defs>
          <filter id="morph-threshold">
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140"
            />
          </filter>
        </defs>
      </svg>

      <div
        ref={stage}
        aria-hidden
        className="grid select-none antialiased [text-rendering:geometricPrecision]"
        style={{ fontSize: "min(28vw, 46vh)" }}
      >
        {WORDS.map((word, index) => (
          <span
            key={word.text}
            ref={(el) => {
              layers.current[index] = el;
            }}
            style={{ opacity: index === 0 ? 1 : 0 }}
            className="col-start-1 row-start-1 flex justify-start whitespace-nowrap font-display font-extrabold leading-none tracking-[-.06em]"
          >
            {[...word.text].map((char, i) => (
              <span
                key={i}
                className={i === word.accent ? "text-brand-lime" : "text-white"}
              >
                {char}
              </span>
            ))}
          </span>
        ))}
      </div>
    </>
  );
}

export default function NotFound() {
  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-brand-ink px-3 pb-5 pt-8 sm:px-4 sm:pb-8 sm:pt-12">
        <p className="shrink-0 text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
          Page not found
        </p>

        <h1 className="sr-only">404, page not found</h1>

        {/* Takes all the free height, so nothing ever scrolls */}
        <div className="flex min-h-0 flex-1 items-center">
          <MorphingWord />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
          className="flex shrink-0 flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-12"
        >
          <p className="max-w-xl text-pretty font-heading text-lg font-medium leading-snug tracking-[-.02em] text-white/80 sm:text-2xl">
            We couldn’t find that page. The link may be outdated, or the page
            may have moved.
          </p>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <LinkButton href="/" variant="on-dark" size="lg">
              Return home <ArrowUpRight aria-hidden="true" />
            </LinkButton>
            <nav aria-label="Helpful links" className="hidden sm:block">
              <ul className="flex flex-wrap gap-2 sm:gap-3">
                {LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-5 text-sm font-medium text-white/80 transition-colors duration-150 hover:border-brand-lime hover:text-brand-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-lime"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </motion.div>
      </main>
    </MotionConfig>
  );
}