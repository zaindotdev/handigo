"use client";

import { IMAGES, imageUrl } from "@/lib/landing-content";
import { BadgeCheck, CircleDollarSign, MessageSquare, Star } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import Image from "next/image";
import { Lift, Reveal } from "./reveal";

const WORDS = [
  { text: "Hire", color: "text-white" },
  { text: "safely.", color: "text-brand-lime" },
];

// `kind` picks the tile style. `span` controls the bento layout.
const FEATURES = [
  {
    icon: BadgeCheck,
    title: "Verified professionals",
    desc: "Identity checks and real job history.",
    kind: "image",
    image: IMAGES.kitchen,
    span: "sm:col-span-2 lg:row-span-2",
  },
  {
    icon: CircleDollarSign,
    title: "Clear, upfront pricing",
    desc: "See the cost before you commit. No surprises after the job starts.",
    kind: "lime",
    span: "sm:col-span-2",
  },
  {
    icon: MessageSquare,
    title: "One job, one record",
    desc: "Messages and the accepted offer stay together.",
    kind: "glass",
    span: "",
  },
  {
    icon: Star,
    title: "Ratings you can trust",
    desc: "Reviews come only from completed jobs.",
    kind: "image",
    image: IMAGES.drill,
    span: "",
  },
] as const;

export function MarketplaceSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="marketplace-heading"
        className="w-full overflow-hidden bg-brand-ink pb-20 pt-14 text-white sm:pb-28 sm:pt-20"
      >
        <div className="px-3 sm:px-4">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
            Why Handigo
          </p>
          <div className="mt-3 flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <motion.h2
              id="marketplace-heading"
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
            <p className="max-w-64 border-s-2 border-brand-lime ps-4 font-heading text-lg font-medium leading-snug tracking-[-.01em] text-white/70 2xl:mb-4">
              Context for customers. A fair shot for good pros.
            </p>
          </div>
        </div>

        <div className="mx-auto mt-8 grid auto-rows-64 grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:auto-rows-60 lg:grid-cols-4 lg:gap-5 lg:px-8">
          {FEATURES.map((feature, index) => (
            <Reveal
              as="article"
              key={feature.title}
              delay={(index % 3) * 0.08}
              className={feature.span}
            >
              <Lift className="h-full">
                {feature.kind === "image" ? (
                  <div className="group relative h-full overflow-hidden rounded-3xl bg-brand-ink">
                    <Image
                      src={imageUrl(
                        feature.image.id,
                        feature.span ? 1200 : 800,
                      )}
                      alt={feature.image.alt}
                      fill
                      sizes={
                        feature.span
                          ? "(min-width: 1024px) 50vw, 100vw"
                          : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      }
                      className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-brand-ink/90 via-brand-ink/30 to-brand-ink/10" />
                    <span className="absolute start-5 top-5 flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                      <feature.icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                      <h3
                        className={`font-heading font-semibold text-white ${
                          feature.span ? "text-3xl sm:text-4xl" : "text-xl"
                        }`}
                      >
                        {feature.title}
                      </h3>
                      <p className="mt-2 max-w-sm text-sm leading-6 text-white/75">
                        {feature.desc}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`flex h-full flex-col justify-between rounded-3xl p-6 ${
                      feature.kind === "lime"
                        ? "bg-brand-lime text-brand-ink"
                        : "border border-white/10 bg-white/[.06] text-white"
                    }`}
                  >
                    <feature.icon
                      className={`size-8 ${
                        feature.kind === "lime"
                          ? "text-brand-ink"
                          : "text-brand-lime"
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <h3
                        className={`font-heading font-semibold ${
                          feature.kind === "lime"
                            ? "text-3xl sm:text-4xl"
                            : "text-xl"
                        }`}
                      >
                        {feature.title}
                      </h3>
                      <p
                        className={`mt-2 max-w-sm text-sm leading-6 ${
                          feature.kind === "lime"
                            ? "text-brand-ink/75"
                            : "text-white/60"
                        }`}
                      >
                        {feature.desc}
                      </p>
                    </div>
                  </div>
                )}
              </Lift>
            </Reveal>
          ))}
        </div>
      </section>
    </MotionConfig>
  );
}