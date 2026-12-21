"use client";

import { LinkButton } from "@/components/ui/button";
import { IMAGES, imageUrl } from "@/lib/landing-content";
import { ArrowUpRight, HandCoins, ListChecks, MapPinned, TrendingUp } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import { Lift, Reveal } from "./reveal";

const WORDS = [
  { text: "Get", color: "text-foreground" },
  { text: "more", color: "text-foreground" },
  { text: "jobs.", color: "text-primary" },
];

const BENEFITS = [
  { icon: MapPinned, title: "Work nearby", desc: "Requests that match your service area." },
  { icon: ListChecks, title: "Choose your work", desc: "Send offers only when the job fits." },
  { icon: HandCoins, title: "Name your price", desc: "Set a fair quote and explain your approach." },
  { icon: TrendingUp, title: "Grow your name", desc: "Turn great work into ratings and repeat customers." },
];

export function ProsSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section
        id="for-professionals"
        aria-labelledby="pros-heading"
        className="relative z-10 -mt-10 w-full overflow-x-clip bg-background pb-20 pt-20 [overflow-anchor:none] sm:-mt-16 sm:pb-28 sm:pt-28"
      >
        <div className="px-3 sm:px-4">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-muted-foreground">
            For electricians, plumbers, cleaners and more
          </p>
          <div className="mt-3 flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <motion.h2
              id="pros-heading"
              className="flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display text-[10vw] font-extrabold leading-[.9] tracking-[-.04em] 2xl:w-auto 2xl:shrink-0"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.4 }}
            >
              {WORDS.map((word, index) => (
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
        </div>

        {/*
          Rows are only fixed from sm up. On mobile every tile has its own
          real height, so nothing can overflow its cell and overlap the next.
          `relative` on every wrapper keeps the paint order identical before
          and after the entrance animation (no snap or flash at the end).
        */}
        <div className="isolate mt-8 grid grid-cols-1 gap-4 px-3 sm:auto-rows-60 sm:grid-cols-2 sm:px-4 lg:grid-cols-4 lg:gap-5">
          {/* Image tile with the call to action */}
          <Reveal className="relative sm:col-span-2 sm:row-span-2">
            <div className="relative h-112 overflow-hidden rounded-3xl bg-brand-ink sm:h-full">
              <Image
                src={imageUrl(IMAGES.grinder.id, 1200)}
                alt={IMAGES.grinder.alt}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-linear-to-t from-brand-ink/90 via-brand-ink/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <h3 className="font-heading text-3xl font-semibold text-white sm:text-5xl">
                  Grow your business
                </h3>
                <p className="mt-2 max-w-sm text-pretty text-white/75">
                  Join verified pros who win work one project at a time.
                </p>
                <LinkButton
                  href="/register"
                  variant="on-dark"
                  size="lg"
                  className="mt-6"
                >
                  Become a Handigo Pro <ArrowUpRight aria-hidden="true" />
                </LinkButton>
              </div>
            </div>
          </Reveal>

          {/* Ink tiles */}
          {BENEFITS.map((benefit, index) => (
            <Reveal
              key={benefit.title}
              delay={index * 0.08}
              className="relative min-h-56 sm:min-h-0"
            >
              <Lift className="h-full">
                <div className="flex h-full min-h-56 flex-col justify-between rounded-3xl bg-brand-ink p-6 text-white sm:min-h-0">
                  <div className="flex items-start justify-between">
                    <span className="flex size-11 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                      <benefit.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-4xl font-extrabold leading-none tracking-[-.04em] text-white/15">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-heading text-xl font-semibold">
                      {benefit.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-white/65">
                      {benefit.desc}
                    </p>
                  </div>
                </div>
              </Lift>
            </Reveal>
          ))}
        </div>
      </section>
    </MotionConfig>
  );
}