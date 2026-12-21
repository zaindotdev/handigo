import React from "react";
import { RoleRouteGuard } from "@/components/auth/role-route-guard";
import {
  AppNavigation,
  SidebarInset,
  SidebarProvider,
} from "@/components/shared/app-navigation";

export default function TechnicianLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleRouteGuard role="TECHNICIAN">
      <SidebarProvider>
        <AppNavigation />
        <SidebarInset>{children}</SidebarInset>
      </SidebarProvider>
    </RoleRouteGuard>
  );
}
