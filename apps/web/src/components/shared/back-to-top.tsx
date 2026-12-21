"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowUp } from "lucide-react";
import Link from "next/link";

// Higher is faster. 1 = original, 3 = three times faster
const SPEED = 3;

type Beat = number | { height: number }; // a number is a rest, in seconds

const SEQUENCE: Beat[] = [
  0.5,
  { height: 38 },
  { height: 26 },
  { height: 46 },
  1.1,
  { height: 32 },
  { height: 44 },
  0.6,
  { height: 24 },
  { height: 40 },
  { height: 30 },
  { height: 48 },
  1.4,
  { height: 42 },
  { height: 28 },
  0.8,
];

type Ease = "easeOut" | "easeIn" | "linear";
type Frame = { dt: number; y: number; blur: number; ease: Ease };

function buildFrames(): Frame[] {
  const frames: Frame[] = [];

  for (const beat of SEQUENCE) {
    if (typeof beat === "number") {
      frames.push({ dt: beat / SPEED, y: 0, blur: 0, ease: "linear" });
      continue;
    }

    const { height } = beat;

    frames.push({
      dt: 0.17 / SPEED,
      y: -height,
      blur: 2.5,
      ease: "easeOut",
    }); // launch
    frames.push({ dt: 0.2 / SPEED, y: 0, blur: 1.5, ease: "easeIn" }); // fall
    frames.push({
      dt: 0.07 / SPEED,
      y: -height * 0.14,
      blur: 0.75,
      ease: "easeOut",
    }); // rebound
    frames.push({ dt: 0.08 / SPEED, y: 0, blur: 0, ease: "easeIn" }); // settle
  }

  return frames;
}

const FRAMES = buildFrames();
const TOTAL = FRAMES.reduce((sum, f) => sum + f.dt, 0);

const TIMES = (() => {
  let elapsed = 0;
  const times = [0];
  for (const f of FRAMES) {
    elapsed += f.dt;
    times.push(elapsed / TOTAL);
  }
  return times;
})();

const KEYFRAMES = { y: [0, ...FRAMES.map((f) => f.y)] };

const EASES = FRAMES.map((f) => f.ease);

const BLUR_KEYFRAMES = [
  "blur(0px)",
  ...FRAMES.map((frame) => `blur(${frame.blur}px)`),
];

export function BackToTop() {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="self-start sm:self-auto"
      animate={
        reduce
          ? undefined
          : {
              ...KEYFRAMES,
              filter: BLUR_KEYFRAMES,
            }
      }
      transition={{
        duration: TOTAL,
        times: TIMES,
        ease: EASES,
        repeat: Infinity,
      }}
    >
      <Link
        href="#top"
        aria-label="Back to top"
        className="inline-flex size-11 items-center justify-center rounded-full bg-brand-lime text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowUp className="size-5" aria-hidden="true" />
      </Link>
    </motion.div>
  );
}