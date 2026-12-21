import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://handigo.me";
  const paths = [
    "",
    "/about",
    "/contact",
    "/help",
    "/safety",
    "/terms",
    "/privacy",
    "/refund-policy",
    "/cookie-policy",
    "/business-details",
    "/privacy/third-parties",
    "/blog",
    "/blog/how-to-hire-a-trusted-technician",
    "/blog/prepare-your-home-for-a-service-visit",
    "/blog/essential-home-maintenance-checklist",
  ];
  return paths.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date("2026-09-13"),
    changeFrequency: path.startsWith("/blog") ? "monthly" : "yearly",
    priority: path === "" ? 1 : path === "/blog" ? 0.8 : 0.6,
  }));
}
