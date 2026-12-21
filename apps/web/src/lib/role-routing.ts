import type { AuthUser } from "@/mutations/auth";

export type WebRole = AuthUser["role"];

export const ROLE_HOME: Record<WebRole, string> = {
  CUSTOMER: "/c/feed",
  TECHNICIAN: "/t/dashboard",
  ADMIN: "/a",
};

const SHARED_ROUTES = ["/chats", "/profile"];

export function homeForRole(role: WebRole) {
  return ROLE_HOME[role];
}

export function isAllowedRouteForRole(pathname: string, role: WebRole) {
  if (
    pathname === "/onboarding" ||
    SHARED_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    )
  ) {
    return true;
  }

  if (role === "CUSTOMER") return pathname === "/c" || pathname.startsWith("/c/");
  if (role === "TECHNICIAN") return pathname === "/t" || pathname.startsWith("/t/");
  return pathname === "/a" || pathname.startsWith("/a/");
}
export function protectedRouteRedirect(
  pathname: string,
  user: Pick<AuthUser, "role" | "hadOnboarded">,
): string | null {
  const onboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  if (!user.hadOnboarded) {
    return onboarding ? null : `/onboarding?role=${encodeURIComponent(user.role)}`;
  }
  if (onboarding) return homeForRole(user.role);
  if (/^\/(c|t|a)(\/|$)/.test(pathname) && !isAllowedRouteForRole(pathname, user.role)) {
    return homeForRole(user.role);
  }
  return null;
}
