"use client";

import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "@/lib/query";
import SocketProvider from "./socket-provider";
import { AuthSync } from "./auth-sync";
import { NotificationsSync } from "./notification-sync";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <SocketProvider>
      <QueryClientProvider client={queryClient}>
        <AuthSync />
        <NotificationsSync />
        {children}
      </QueryClientProvider>
    </SocketProvider>
  );
}
