"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GetMeQuery } from "@/mutations/auth";
import { getSession, SESSION_CHANGED_EVENT } from "@/lib/session";
import {
  homeForRole,
  protectedRouteRedirect,
  isAllowedRouteForRole,
  type WebRole,
} from "@/lib/role-routing";

interface RoleRouteGuardProps {
  role: WebRole;
  children: React.ReactNode;
}

export function RoleRouteGuard({ role, children }: RoleRouteGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<ReturnType<typeof getSession> | undefined>(undefined);

  useEffect(() => {
    const syncSession = () => setSession(getSession());

    syncSession();
    window.addEventListener(SESSION_CHANGED_EVENT, syncSession);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, syncSession);
  }, []);

  const {
    data: me,
    isError,
    isPending,
    isFetching,
  } = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
    retry: false,
    refetchOnMount: "always",
    enabled: Boolean(session),
  });

  let redirectTo: string | null = null;

  if (session === null || (session && !isPending && !isFetching && (isError || !me?.success))) {
    redirectTo = `/login?redirect=${encodeURIComponent(pathname)}`;
  } else if (
    session &&
    !isPending &&
    !isFetching &&
    me?.success &&
    (me.data.role !== role || !isAllowedRouteForRole(pathname, me.data.role))
  ) {
    redirectTo = protectedRouteRedirect(pathname, me.data) ?? homeForRole(me.data.role);
  }

  if (session && !isPending && !isFetching && me?.success) {
    redirectTo = protectedRouteRedirect(pathname, me.data) ?? redirectTo;
  }

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  const isAuthorized =
    Boolean(session) &&
    !isPending &&
    !isFetching &&
    !redirectTo &&
    me?.success === true &&
    me.data.role === role &&
    isAllowedRouteForRole(pathname, me.data.role);

  return isAuthorized ? children : null;
}
