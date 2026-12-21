import type { MDXComponents } from "mdx/types";

const components: MDXComponents = {
  h1: (props) => (
    <h1
      className="font-heading text-h1 font-semibold"
      {...props}
    />
  ),
  h2: (props) => (
    <h2 className="mt-10 font-heading text-h2 font-semibold" {...props} />
  ),
  h3: (props) => <h3 className="mt-7 font-heading text-h3 font-semibold" {...props} />,
  p: (props) => (
    <p className="mt-4 leading-8 text-muted-foreground" {...props} />
  ),
  ul: (props) => (
    <ul
      className="mt-4 list-disc space-y-2 ps-6 text-muted-foreground"
      {...props}
    />
  ),
  ol: (props) => (
    <ol
      className="mt-4 list-decimal space-y-2 ps-6 text-muted-foreground"
      {...props}
    />
  ),
  strong: (props) => (
    <strong className="font-semibold text-foreground" {...props} />
  ),
  a: (props) => (
    <a
      className="font-medium text-primary underline underline-offset-4 transition-colors duration-150 hover:text-primary-hover"
      {...props}
    />
  ),
  blockquote: (props) => (
    <blockquote
      className="mt-6 border-s-4 border-primary bg-muted p-5 italic"
      {...props}
    />
  ),
};

export function useMDXComponents(): MDXComponents {
  return components;
}
