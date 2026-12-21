import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { protectedRouteRedirect, type WebRole } from "./lib/role-routing";

const API_URL =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_BASE_URL ||
  "http://localhost:8000/api/v1";
const REFRESH_TOKEN_COOKIE = "refreshToken";
const ACCESS_TOKEN_COOKIE = "accessToken";
const ACCESS_TOKEN_MAX_AGE = 60 * 15; // keep in sync with ACCESS_TOKEN_EXPIRY

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const PROTECTED_PATHS = [
  "/chats",
  "/profile",
  "/change-password",
  "/update-account",
  "/onboarding",
  "/c",
  "/t",
  "/a",
];

const PUBLIC_PATHS = [
  "/login",
  "/register",
  "/verify-email",
  "/password-reset",
];

function matches(pathname: string, paths: string[]) {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function redirectToLogin(req: NextRequest, clearCookies = false) {
  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set(
    "redirect",
    req.nextUrl.pathname + req.nextUrl.search,
  );

  const response = NextResponse.redirect(loginUrl);
  if (clearCookies) {
    response.cookies.delete(REFRESH_TOKEN_COOKIE);
    response.cookies.delete(ACCESS_TOKEN_COOKIE);
  }
  return response;
}

async function refreshAccessToken(req: NextRequest) {
  const cookieHeader = req.headers.get("cookie") ?? "";

  try {
    const res = await api.post(
      "/auth/refresh",
      {},
      {
        headers: {
          cookie: cookieHeader,
        },
        timeout: 10000,
  withCredentials: true,
      },
    );

    if (res.status !== 200) {
      console.error(
        "Failed to refresh access token:",
        res.status,
        res.statusText,
      );
      return null;
    }

    const accessToken = res.data?.data?.accessToken ?? res.data?.accessToken;
    if (!accessToken) {
      console.error("No access token returned from refresh endpoint.");
      return null;
    }
    const setCookies = res.headers["set-cookie"] ?? [];

    return { accessToken, setCookies };
  } catch (error) {
    console.error("Failed to refresh access token:", error);
    return null;
  }
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (matches(pathname, PUBLIC_PATHS) || !matches(pathname, PROTECTED_PATHS)) {
    return NextResponse.next();
  }
  if (!req.cookies.has(ACCESS_TOKEN_COOKIE) && !req.cookies.has(REFRESH_TOKEN_COOKIE)) {
    return redirectToLogin(req);
  }

  let cookieHeader = req.headers.get("cookie") ?? "";
  let refreshed: Awaited<ReturnType<typeof refreshAccessToken>> = null;
  try {
    let result = await api.get("/auth/me", {
      headers: { cookie: cookieHeader },
      validateStatus: () => true,
    });
    if (result.status === 401 && req.cookies.has(REFRESH_TOKEN_COOKIE)) {
      refreshed = await refreshAccessToken(req);
      if (!refreshed) return redirectToLogin(req, true);
      cookieHeader = cookieHeader.split(";")
        .filter((cookie) => !cookie.trim().startsWith(`${ACCESS_TOKEN_COOKIE}=`))
        .concat(`${ACCESS_TOKEN_COOKIE}=${refreshed.accessToken}`).join("; ");
      result = await api.get("/auth/me", {
        headers: { cookie: cookieHeader },
        validateStatus: () => true,
      });
    }
    if (result.status >= 500) throw new Error("Authentication service unavailable");
    const user = result.data?.data as { role: WebRole; hadOnboarded: boolean } | undefined;
    if (result.status !== 200 || !user || !["CUSTOMER", "TECHNICIAN", "ADMIN"].includes(user.role)) {
      return redirectToLogin(req, true);
    }
    const destination = protectedRouteRedirect(pathname, user);
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("cookie", cookieHeader);
    const response = destination
      ? NextResponse.redirect(new URL(destination, req.url))
      : NextResponse.next({ request: { headers: requestHeaders } });
    if (refreshed) {
      response.cookies.set(ACCESS_TOKEN_COOKIE, refreshed.accessToken, {
        httpOnly: false,
        secure: req.nextUrl.protocol === "https:",
        sameSite: "strict",
        path: "/",
        maxAge: ACCESS_TOKEN_MAX_AGE,
      });
      refreshed.setCookies.forEach((cookie) => response.headers.append("set-cookie", cookie));
    }
    return response;
  } catch {
    // Protected pages must not render when the session cannot be verified.
    return new NextResponse("Unable to verify your session. Please try again.", { status: 503 });
  }
}
export const config = {
  matcher: [
    "/:path*",
    "/onboarding",
    "/onboarding/:path*",
    "/c/:path*",
    "/t/:path*",
    "/a/:path*",
  ],
};
