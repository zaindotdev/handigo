// src/lib/blog.ts
//
// Single source of truth for every guide. The blog index, the [slug] page and
// the metadata all read from here. The article body lives in
// src/content/blog/<slug>.mdx, so adding a guide is: add an entry below and
// add the matching .mdx file.

export type BlogPost = {
  slug: string;
  title: string;
  /** Short text for cards */
  description: string;
  /** Search and social description, falls back to `description` */
  seoDescription?: string;
  /** Large intro under the title, falls back to `description` */
  lead?: string;
  image: string;
  imageAlt: string;
  category: string;
  /** ISO date, formatted at display time */
  date: string;
  readTime?: string;
};

export const POSTS: BlogPost[] = [
  {
    slug: "how-to-hire-a-trusted-technician",
    title: "How to hire a trusted technician",
    description:
      "A practical checklist for comparing offers, checking context, and agreeing on the work.",
    seoDescription:
      "A practical checklist for comparing technicians and agreeing on home-service work.",
    lead: "Choosing a technician is easier when you compare evidence instead of relying on the lowest number alone.",
    image: "/blog/trusted-technician.svg",
    imageAlt:
      "A customer reviewing a technician profile and home repair checklist",
    category: "Hiring",
    date: "2026-09-13",
    readTime: "5 min read",
  },
  {
    slug: "prepare-your-home-for-a-service-visit",
    title: "Prepare your home for a service visit",
    description:
      "Simple preparation that saves time and gives technicians room to work safely.",
    image: "/blog/service-visit.svg",
    // TODO: copy the alt text, lead sentence and read time from this
    // article's old page.mdx
    imageAlt: "",
    category: "Planning",
    date: "2026-09-13",
  },
  {
    slug: "essential-home-maintenance-checklist",
    title: "An essential home maintenance checklist",
    description:
      "A seasonal routine for spotting small problems before they become urgent jobs.",
    seoDescription:
      "A practical seasonal checklist for identifying home maintenance needs early.",
    lead: "Regular checks help you spot leaks, wear, electrical trouble, and ventilation problems before they become urgent.",
    image: "/blog/maintenance-checklist.svg",
    imageAlt: "Home maintenance tools arranged around a seasonal checklist",
    category: "Maintenance",
    date: "2026-09-13",
    readTime: "6 min read",
  },
];

export function getPost(slug: string) {
  return POSTS.find((post) => post.slug === slug);
}

export function formatPostDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}