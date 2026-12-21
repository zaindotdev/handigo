"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { motion, MotionConfig } from "motion/react";

import { formatPostDate, POSTS } from "@/lib/blog";

const EASE = [0.22, 1, 0.36, 1] as const;

const WORDS = [
  { text: "Home", color: "text-brand-ink" },
  { text: "guides.", color: "text-primary" },
];

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.li
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, delay, ease: EASE }}
    >
      {children}
    </motion.li>
  );
}

export function BlogView() {
  const [featured, ...rest] = POSTS;

  return (
    <MotionConfig reducedMotion="user">
      <main className="w-full overflow-hidden bg-brand-paper pb-20 sm:pb-28">
        {/* Intro */}
        <section
          aria-labelledby="blog-heading"
          className="px-3 pb-12 pt-28 sm:px-4 sm:pb-16 sm:pt-36"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            Handigo guides
          </p>
          <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <motion.h1
              id="blog-heading"
              className="mt-3 flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display text-[12vw] font-extrabold leading-[.9] tracking-[-.04em] 2xl:w-auto 2xl:shrink-0"
              initial="hidden"
              animate="visible"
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
                          ease: EASE,
                          delay: index * 0.15,
                        },
                      },
                    }}
                  >
                    {word.text}
                  </motion.span>
                </span>
              ))}
            </motion.h1>
          </div>
          <p className="mt-8 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
            Practical guidance for customers and technicians, written around the moments that affect
            real home-service jobs.
          </p>
        </section>

        {/* Guides */}
        <ul className="mx-auto grid gap-4 px-4 sm:px-6 md:grid-cols-2 lg:gap-5 lg:px-8">
          {/* Featured guide */}
          <Reveal className="md:col-span-2">
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
              className="h-full"
            >
              <Link
                href={`/blog/${featured.slug}`}
                className="group grid h-full overflow-hidden rounded-3xl border border-border bg-background transition-colors duration-300 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:grid-cols-[1.1fr_.9fr]"
              >
                <div className="relative aspect-video overflow-hidden bg-brand-ink lg:aspect-auto lg:min-h-96">
                  <Image
                    src={featured.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 55vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                  />
                </div>
                <div className="flex flex-col justify-between gap-8 p-6 sm:p-8 lg:p-10">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-brand-lime px-3 py-1 text-xs font-bold text-brand-ink">
                        {featured.category}
                      </span>
                      <span className="text-xs font-medium text-muted-foreground">
                        {formatPostDate(featured.date)}
                      </span>
                    </div>
                    <h2 className="mt-5 text-balance font-display text-3xl font-extrabold leading-[1.02] tracking-[-.03em] transition-colors group-hover:text-primary sm:text-5xl">
                      {featured.title}
                    </h2>
                    <p className="mt-4 max-w-md text-pretty leading-7 text-muted-foreground">
                      {featured.description}
                    </p>
                  </div>
                  <span className="flex items-center gap-3 text-sm font-semibold text-brand-ink">
                    <span
                      className="flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
                      aria-hidden
                    >
                      <ArrowUpRight className="size-5" />
                    </span>
                    Read guide
                  </span>
                </div>
              </Link>
            </motion.div>
          </Reveal>

          {/* Other guides */}
          {rest.map((post, index) => (
            <Reveal key={post.slug} delay={(index + 1) * 0.08}>
              <motion.div
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                className="h-full"
              >
                <Link
                  href={`/blog/${post.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-background transition-colors duration-300 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="relative aspect-video overflow-hidden bg-brand-ink">
                    <Image
                      src={post.image}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 50vw, 100vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-8 p-6 sm:p-8">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-full bg-brand-lime px-3 py-1 text-xs font-bold text-brand-ink">
                          {post.category}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {formatPostDate(post.date)}
                        </span>
                      </div>
                      <h2 className="mt-5 text-balance font-heading text-2xl font-semibold leading-tight tracking-[-.02em] transition-colors group-hover:text-primary sm:text-3xl">
                        {post.title}
                      </h2>
                      <p className="mt-3 text-pretty leading-7 text-muted-foreground">
                        {post.description}
                      </p>
                    </div>
                    <span className="flex items-center gap-3 text-sm font-semibold text-brand-ink">
                      <span
                        className="flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
                        aria-hidden
                      >
                        <ArrowUpRight className="size-5" />
                      </span>
                      Read guide
                    </span>
                  </div>
                </Link>
              </motion.div>
            </Reveal>
          ))}
        </ul>
      </main>
    </MotionConfig>
  );
}
