// components/auth/auth-shell.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { IMAGES, imageUrl } from "@/lib/landing-content";

const EASE = [0.22, 1, 0.36, 1] as const;

type Word = { text: string; color: string };

type AuthShellProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  words: Word[];
  blurb: string;
  image?: { id: string; alt: string };
  back?: { href: string; label: string };
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthShell({
  eyebrow = "Account access",
  title,
  description,
  words,
  blurb,
  image = IMAGES.ladder,
  back,
  children,
  footer,
}: AuthShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-screen w-full bg-brand-paper lg:grid-cols-[1.05fr_1fr]">
        {/* Brand panel */}
        <aside className="relative hidden bg-brand-ink lg:block">
          <div className="relative sticky top-0 flex h-screen flex-col justify-between overflow-hidden p-8 xl:p-12">
            <Image
              src={imageUrl(image.id, 1600)}
              alt=""
              fill
              priority
              sizes="52vw"
              className="object-cover opacity-50"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-linear-to-b from-brand-ink via-brand-ink/40 to-brand-ink"
            />

            <Link
              href="/"
              className="relative z-10 inline-flex min-h-11 items-center self-start rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-display text-2xl font-extrabold tracking-[-.04em] text-white">
                Handigo<span className="text-brand-lime">.</span>
              </span>
            </Link>

            <div className="relative z-10">
              <div
                aria-hidden
                className="flex flex-wrap gap-x-[.25em] font-display text-[clamp(3.5rem,7.2vw,9rem)] font-extrabold leading-[.9] tracking-[-.04em]"
              >
                {words.map((word, index) => (
                  <span
                    key={word.text}
                    className="inline-block overflow-hidden pb-[.08em]"
                  >
                    <motion.span
                      className={`inline-block ${word.color}`}
                      initial={{ y: "110%", opacity: 0 }}
                      animate={{ y: "0%", opacity: 1 }}
                      transition={{
                        duration: 0.9,
                        ease: EASE,
                        delay: 0.1 + index * 0.15,
                      }}
                    >
                      {word.text}
                    </motion.span>
                  </span>
                ))}
              </div>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE, delay: 0.5 }}
                className="mt-8 max-w-sm border-s-2 border-brand-lime ps-4 font-heading text-lg font-medium leading-snug tracking-[-.01em] text-white/70"
              >
                {blurb}
              </motion.p>
            </div>
          </div>
        </aside>

        {/* Form panel */}
        <main className="flex min-h-screen flex-col px-4 pb-10 pt-4 sm:px-8">
          <div className="lg:hidden">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-display text-xl font-extrabold tracking-[-.04em] text-brand-ink">
                Handigo<span className="text-primary">.</span>
              </span>
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-center py-8">
            <motion.section
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="w-full max-w-md"
            >
              {back && (
                <motion.div
                  initial="rest"
                  whileHover="hover"
                  whileTap={{ scale: 0.96 }}
                  className="mb-8 inline-flex"
                >
                  <Link
                    href={back.href}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-background/60 py-1 ps-1 pe-4 text-sm font-semibold text-brand-ink transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex size-9 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                      <motion.span
                        variants={{ rest: { x: 0 }, hover: { x: -2 } }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 22,
                        }}
                        className="flex"
                      >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                      </motion.span>
                    </span>
                    {back.label}
                  </Link>
                </motion.div>
              )}

              <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
                {eyebrow}
              </p>
              <h1 className="mt-3 font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] text-brand-ink sm:text-5xl">
                {title}
              </h1>
              {description && (
                <p className="mt-4 text-pretty leading-7 text-muted-foreground">
                  {description}
                </p>
              )}

              <div className="mt-6">{children}</div>

              {footer && <div className="mt-4">{footer}</div>}
            </motion.section>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

export const authInputClass = "h-12 rounded-full px-5";
