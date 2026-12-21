// src/content/blog/index.ts
//
// Maps each slug to its MDX file. Every import is written out in full, which
// works with Turbopack and webpack and fails with a clear "file not found"
// message if a path is wrong. When you add a guide, add its line here, add the
// entry in src/lib/blog.ts, and add the .mdx file next to this one.
import type { ComponentType } from "react";

type Article = () => Promise<{ default: ComponentType }>;

export const articles: Record<string, Article> = {
    // The slugs in this file must match the slugs in src/lib/blog.ts. If you add a guide, add it to both places.
  "how-to-hire-a-trusted-technician": () =>
    import("./how-to-hire-a-trusted-technician.mdx"),
  "prepare-your-home-for-a-service-visit": () =>
    import("./prepare-your-home-for-a-service-visit.mdx"),
  "essential-home-maintenance-checklist": () =>
    import("./essential-home-maintenance-checklist.mdx"),
};