// src/components/site/blog-article.tsx
"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { motion, MotionConfig } from "motion/react";

import { LinkButton } from "@/components/ui/button";
import { formatPostDate, type BlogPost } from "@/lib/blog";

const EASE = [0.22, 1, 0.36, 1] as const;

function FadeUp({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Shared frame for every guide: header, hero image, the MDX body, related
 * guides and a closing call to action. The article body is passed as children.
 */
export function ArticleShell({
  post,
  related,
  children,
}: {
  post: BlogPost;
  related: BlogPost[];
  children: ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <main className="w-full overflow-hidden bg-brand-paper pb-20 sm:pb-28">
        <article>
          {/* Header */}
          <header className="mx-auto max-w-5xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 sm:pt-36 lg:px-8">
            <FadeUp>
              <Link
                href="/blog"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold transition-colors hover:border-brand-lime hover:bg-brand-lime/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ArrowLeft className="size-4" aria-hidden />
                All guides
              </Link>
            </FadeUp>

            <FadeUp delay={0.05} className="mt-8 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-brand-lime px-3 py-1 text-xs font-bold text-brand-ink">
                {post.category}
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                {formatPostDate(post.date)}
                {post.readTime ? ` · ${post.readTime}` : ""}
              </span>
            </FadeUp>

            <FadeUp delay={0.1}>
              <h1 className="mt-5 text-balance font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-6xl lg:text-7xl">
                {post.title}
              </h1>
            </FadeUp>

            <FadeUp delay={0.18}>
              <p className="mt-6 max-w-2xl text-pretty border-s-2 border-primary ps-4 font-heading text-xl font-medium leading-snug tracking-[-.01em] text-brand-ink/75 sm:text-2xl">
                {post.lead ?? post.description}
              </p>
            </FadeUp>
          </header>

          {/* Hero image */}
          <FadeUp
            delay={0.25}
            className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8"
          >
            <div className="relative aspect-video overflow-hidden rounded-3xl bg-brand-ink">
              <Image
                src={post.image}
                alt={post.imageAlt}
                fill
                priority
                sizes="(min-width: 1024px) 1024px, 100vw"
                className="object-cover"
              />
            </div>
          </FadeUp>

          {/* Body, styled by src/components/site/mdx-components.tsx */}
          <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6 sm:pt-16">
            {children}
          </div>
        </article>

        {/* Related guides */}
        {related.length > 0 && (
          <section
            aria-labelledby="related-heading"
            className="mx-auto mt-24 max-w-6xl px-4 sm:px-6 lg:px-8"
          >
            <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
              Keep reading
            </p>
            <h2
              id="related-heading"
              className="mt-2 font-display text-4xl font-extrabold tracking-[-.04em] sm:text-5xl"
            >
              More guides
            </h2>

            <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:gap-5">
              {related.map((item) => (
                <li key={item.slug}>
                  <motion.div
                    whileHover={{ y: -4 }}
                    transition={{ type: "spring", stiffness: 300, damping: 24 }}
                    className="h-full"
                  >
                    <Link
                      href={`/blog/${item.slug}`}
                      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-background transition-colors duration-300 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <div className="relative aspect-video overflow-hidden bg-brand-ink">
                        <Image
                          src={item.image}
                          alt=""
                          fill
                          sizes="(min-width: 768px) 50vw, 100vw"
                          className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                        />
                      </div>
                      <div className="flex flex-1 items-end justify-between gap-4 p-6">
                        <div>
                          <span className="rounded-full bg-brand-lime px-3 py-1 text-xs font-bold text-brand-ink">
                            {item.category}
                          </span>
                          <h3 className="mt-4 text-balance font-heading text-xl font-semibold leading-tight tracking-[-.01em] transition-colors group-hover:text-primary sm:text-2xl">
                            {item.title}
                          </h3>
                        </div>
                        <span
                          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
                          aria-hidden
                        >
                          <ArrowUpRight className="size-5" />
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Closing call to action */}
        <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 rounded-3xl bg-brand-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
                Ready when you are
              </p>
              <h2 className="mt-2 font-display text-4xl font-extrabold leading-[.95] tracking-[-.04em] sm:text-5xl">
                Post a <span className="text-brand-lime">job.</span>
              </h2>
              <p className="mt-3 max-w-md text-pretty leading-7 text-white/70">
                Compare offers and hire a verified pro near you.
              </p>
            </div>
            <LinkButton
              href="/register"
              variant="on-dark"
              size="lg"
              className="shrink-0 self-start sm:self-auto"
            >
              Get started <ArrowUpRight aria-hidden="true" />
            </LinkButton>
          </div>
        </section>
      </main>
    </MotionConfig>
  );
}