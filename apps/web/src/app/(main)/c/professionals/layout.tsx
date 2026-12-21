import type { ReactNode } from "react";
import { RoleRouteGuard } from "@/components/auth/role-route-guard";

export default function ProfessionalsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <RoleRouteGuard role="CUSTOMER">{children}</RoleRouteGuard>;
}
