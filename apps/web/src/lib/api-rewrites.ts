export function apiRewrites(internalApiUrl: string | undefined, nodeEnv: string | undefined) {
  // Rewrites are embedded at build time.
  const base =
    internalApiUrl?.trim() || (nodeEnv === "development" ? "http://localhost:8000/api/v1" : "");
  if (!base) return [];
  const url = new URL(base);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "INTERNAL_API_URL must be an HTTP(S) API base URL without credentials, query or fragment",
    );
  }
  const path = url.pathname.replace(/\/$/, "");
  if (path && path !== "/api/v1") throw new Error("INTERNAL_API_URL must use /api/v1 or an origin");
  return [{ source: "/api/v1/:path*", destination: `${url.origin}/api/v1/:path*` }];
}
