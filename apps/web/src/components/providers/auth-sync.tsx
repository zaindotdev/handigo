"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { clearSession } from "@/lib/session";
import { subscribeToRemoteLogout } from "@/lib/auth-sync";

export function AuthSync() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    return subscribeToRemoteLogout(() => {
      clearSession();
      queryClient.clear();
      toast("You’ve been logged out in all the tabs.");
      router.replace("/login");
    });
  }, [router, queryClient]);

  return null;
}
