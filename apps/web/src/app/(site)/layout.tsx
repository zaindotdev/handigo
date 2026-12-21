import { SiteFooter } from "@/components/shared/footer";
import { SiteHeader } from "@/components/shared/header";
import React from "react";

interface LayoutProps {
  children: React.ReactNode;
}
const Layout = ({ children }: LayoutProps) => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
};

export default Layout;
