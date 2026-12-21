"use client";
const SESSION_KEY = "session";
export const SESSION_CHANGED_EVENT = "handigo:session-changed";

export type AccountType = "customer" | "technician" | "admin";

export interface Session {
  accessToken: string;
  refreshToken?: string;
  accountType: AccountType;
}

export function setSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ accountType: session.accountType }));
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `accessToken=${session.accessToken}; path=/; max-age=900${secure}; samesite=lax`;
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;

  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    if (!["customer", "technician", "admin"].includes(parsed.accountType)) return null;
    const metadata = JSON.stringify({ accountType: parsed.accountType });
    if (raw !== metadata) localStorage.setItem(SESSION_KEY, metadata);
    const cookie = document.cookie
      .split(";")
      .find((value) => value.trim().startsWith("accessToken="));
    const accessToken = cookie
      ? decodeURIComponent(cookie.trim().slice("accessToken=".length))
      : "";
    return { accountType: parsed.accountType, accessToken };
  } catch {
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
  document.cookie = "accessToken=; path=/; max-age=0; samesite=lax";
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

/**
 * Returns the Authorization header value for the current session,
 * or null if there is no valid session/access token.
 */
export function getAuthHeader(): { Authorization: string } | null {
  const session = getSession();
  if (!session?.accessToken) return null;
  return { Authorization: `Bearer ${session.accessToken}` };
}
