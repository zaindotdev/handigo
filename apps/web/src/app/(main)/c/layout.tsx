import React from "react";
import { RoleRouteGuard } from "@/components/auth/role-route-guard";
import {
  AppNavigation,
  SidebarInset,
  SidebarProvider,
} from "@/components/shared/app-navigation";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleRouteGuard role="CUSTOMER">
      <SidebarProvider>
        <AppNavigation />
        <SidebarInset>{children}</SidebarInset>
      </SidebarProvider>
    </RoleRouteGuard>
  );
}
