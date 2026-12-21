// next.config.ts
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import createMDX from "@next/mdx";

const withMDX = createMDX();

const isVercel = Boolean(process.env.VERCEL);
const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  reactCompiler: true,
  experimental: {
    useTypeScriptCli: false,
  },
  // Vercel produces its own server bundle. Standalone is only for Docker/self-hosting.
  ...(isVercel ? {} : { output: "standalone" as const }),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiOrigin}/api/v1/:path*`,
      },
    ];
  },
};

const configuredNext = withMDX(nextConfig);

const sentryOptions = {
  org: "zaindotdev",
  project: "handigo",
  silent: !process.env.CI,
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
};

export default process.env.NODE_ENV === "production" && process.env.SENTRY_DSN
  ? withSentryConfig(configuredNext, sentryOptions)
  : configuredNext;
