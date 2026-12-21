// src/components/site/mdx-components.tsx
//
// Required by @next/mdx. These style plain markdown in every article, so the
// .mdx files stay free of classes. If you already have this file, merge the
// entries below into it.
import type { MDXComponents } from "mdx/types";
import Link from "next/link";

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h2: (props) => (
      <h2
        className="mt-14 text-balance font-heading text-3xl font-semibold leading-tight tracking-[-.02em] text-brand-ink first:mt-0 sm:text-4xl"
        {...props}
      />
    ),
    h3: (props) => (
      <h3
        className="mt-10 font-heading text-2xl font-semibold tracking-[-.01em] text-brand-ink"
        {...props}
      />
    ),
    p: (props) => (
      <p
        className="mt-5 text-pretty text-lg leading-8 text-foreground/80"
        {...props}
      />
    ),
    ul: (props) => (
      <ul
        className="mt-5 list-disc space-y-3 ps-6 text-lg leading-8 text-foreground/80 marker:text-primary"
        {...props}
      />
    ),
    ol: (props) => (
      <ol
        className="mt-5 list-decimal space-y-3 ps-6 text-lg leading-8 text-foreground/80 marker:font-bold marker:text-primary"
        {...props}
      />
    ),
    li: (props) => <li className="ps-1" {...props} />,
    strong: (props) => (
      <strong className="font-semibold text-brand-ink" {...props} />
    ),
    a: ({ href = "", ...props }) =>
      href.startsWith("/") ? (
        <Link
          href={href}
          className="font-semibold text-primary underline underline-offset-4"
          {...props}
        />
      ) : (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-primary underline underline-offset-4"
          {...props}
        />
      ),
    blockquote: (props) => (
      <blockquote
        className="my-12 rounded-3xl border-s-4 border-brand-lime bg-brand-ink p-6 text-white sm:p-8 [&_p]:mt-0 [&_p]:text-lg [&_p]:leading-8 [&_p]:text-white/85"
        {...props}
      />
    ),
    hr: () => <hr className="my-12 border-border" />,
    ...components,
  };
}