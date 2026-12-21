import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://handigo.me";
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/about", "/contact", "/help", "/safety", "/terms", "/privacy", "/blog/"],
      disallow: ["/a/", "/c/", "/t/", "/chats/", "/", "/onboarding/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
