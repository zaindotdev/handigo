"use client";

import { IMAGES, imageUrl } from "@/lib/landing-content";
import { ArrowUpRight } from "lucide-react";
import {
  motion,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { Lift, Reveal } from "./reveal";

const WORDS = [
  { text: "Every", color: "text-brand-ink" },
  { text: "home", color: "text-brand-ink" },
  { text: "job.", color: "text-primary" },
];

// `span` controls the bento layout from md upward.
const SERVICES = [
  {
    name: "Electrician",
    desc: "Wiring, lights, fans, switchboards and fault finding.",
    image: IMAGES.lamp,
    span: "md:col-span-2 lg:row-span-2",
    featured: true,
  },
  {
    name: "Plumber",
    desc: "Leaks, drains, geysers and kitchen or bathroom fittings.",
    image: IMAGES.faucet,
    span: "md:col-span-2",
    featured: false,
  },
  {
    name: "AC repair",
    desc: "Servicing, gas refills and installs.",
    image: IMAGES.ladder,
    span: "",
    featured: false,
  },
  {
    name: "Cleaning",
    desc: "Deep cleans, sofas, carpets and move-outs.",
    image: IMAGES.window,
    span: "",
    featured: false,
  },
  {
    name: "Painting",
    desc: "Interior, exterior and touch-ups.",
    image: IMAGES.paint,
    span: "lg:col-span-2",
    featured: false,
  },
  {
    name: "Handyman",
    desc: "Assembly, shelves, doors and small repairs.",
    image: IMAGES.drill,
    span: "lg:col-span-2",
    featured: false,
  },
];

type Service = (typeof SERVICES)[number];

const STICKY_TOP_REM = 5; // clears the site header
const STACK_OFFSET_PX = 14; // how much of each buried card peeks out

function href(service: Service) {
  return `/c/professionals?category=${encodeURIComponent(service.name)}`;
}

/* ------------------------------------------------------------------ */
/* Mobile: stacking deck                                               */
/* ------------------------------------------------------------------ */

function StackCard({
  service,
  index,
  total,
  progress,
}: {
  service: Service;
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const reduce = useReducedMotion();

  // Cards shrink a little as later cards slide over them. The last card
  // has nothing on top of it, so it stays at full size.
  const targetScale = index === total - 1 ? 1 : 1 - (total - index) * 0.04;
  const scale = useTransform(progress, [index / total, 1], [1, targetScale]);

  return (
    <li
      className="sticky h-112"
      style={{ top: `calc(${STICKY_TOP_REM}rem + ${index * STACK_OFFSET_PX}px)` }}
    >
      <motion.div
        style={{ scale: reduce ? 1 : scale }}
        className="h-full origin-top transform-gpu will-change-transform"
      >
        <Link
          href={href(service)}
          className="group relative block h-full overflow-hidden rounded-3xl bg-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Image
            src={imageUrl(service.image.id, 900)}
            alt={service.image.alt}
            fill
            sizes="100vw"
            className="object-cover"
          />

          <div className="absolute inset-0 bg-linear-to-t from-brand-ink/90 via-brand-ink/25 to-transparent" />

          <span className="absolute inset-e-4 top-4 flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
            <ArrowUpRight className="size-5" aria-hidden="true" />
          </span>

          <span className="absolute inset-s-4 top-4 flex size-10 items-center justify-center rounded-full bg-black/40 font-display text-sm font-extrabold text-white">
            {String(index + 1).padStart(2, "0")}
          </span>

          <div className="absolute inset-x-0 bottom-0 p-5">
            <h3 className="font-heading text-4xl font-semibold text-white">
              {service.name}
            </h3>
            <p className="mt-2 max-w-sm text-base leading-6 text-white/75">
              {service.desc}
            </p>
          </div>
        </Link>
      </motion.div>
    </li>
  );
}

function StackedServices() {
  const containerRef = useRef<HTMLUListElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  return (
    <ul
      ref={containerRef}
      className="mt-8 flex flex-col gap-6 px-4 pb-6 [overflow-anchor:none] sm:px-6 md:hidden"
    >
      {SERVICES.map((service, index) => (
        <StackCard
          key={service.name}
          service={service}
          index={index}
          total={SERVICES.length}
          progress={scrollYProgress}
        />
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* md and up: bento grid                                               */
/* ------------------------------------------------------------------ */

function BentoServices() {
  return (
    <ul className="mx-auto mt-8 hidden auto-rows-72 grid-cols-2 gap-4 px-6 md:grid lg:auto-rows-60 lg:grid-cols-4 lg:gap-5 lg:px-8">
      {SERVICES.map((service, index) => (
        <Reveal
          as="li"
          key={service.name}
          delay={(index % 3) * 0.08}
          className={service.span}
        >
          <Lift className="h-full">
            <Link
              href={href(service)}
              className="group relative block h-full overflow-hidden rounded-3xl bg-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <Image
                src={imageUrl(service.image.id, service.featured ? 1200 : 800)}
                alt={service.image.alt}
                fill
                sizes={
                  service.featured
                    ? "(min-width: 1024px) 50vw, 100vw"
                    : "(min-width: 1024px) 25vw, 50vw"
                }
                className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
              />

              <div className="absolute inset-0 bg-linear-to-t from-brand-ink/90 via-brand-ink/25 to-transparent transition-colors duration-300 group-hover:from-brand-ink/95" />

              <span className="absolute inset-e-4 top-4 flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none">
                <ArrowUpRight className="size-5" aria-hidden="true" />
              </span>

              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <h3
                  className={`font-heading font-semibold text-white ${
                    service.featured ? "text-3xl lg:text-5xl" : "text-2xl"
                  }`}
                >
                  {service.name}
                </h3>
                <p
                  className={`mt-2 max-w-sm leading-6 text-white/75 ${
                    service.featured ? "text-base" : "text-sm"
                  }`}
                >
                  {service.desc}
                </p>
              </div>
            </Link>
          </Lift>
        </Reveal>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                             */
/* ------------------------------------------------------------------ */

export function ServicesSection() {
  return (
    <MotionConfig reducedMotion="user">
      {/*
        overflow-x-clip, not overflow-hidden: overflow-hidden turns the
        section into a scroll container and breaks position: sticky.
        overflow-anchor: none stops the browser from "correcting" the scroll
        position when the sticky stack releases, which caused the jump.
      */}
      <section
        id="services"
        aria-labelledby="services-heading"
        className="w-full overflow-x-clip bg-brand-paper pb-20 pt-0 [overflow-anchor:none] sm:pb-28"
      >
        <div className="px-3 sm:px-4">
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            Services
          </p>
          <div className="mt-3 flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <motion.h2
              id="services-heading"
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
          </div>
        </div>

        <StackedServices />
        <BentoServices />
      </section>
    </MotionConfig>
  );
}