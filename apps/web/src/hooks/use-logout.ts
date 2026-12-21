"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { LogoutMutation } from "@/mutations/auth";
import { clearSession } from "@/lib/session";
import { broadcastLogout } from "@/lib/auth-sync";
import { unregisterWebPush } from "@/lib/push";

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: LogoutMutation,
    onSettled: () => {
      void unregisterWebPush();
      clearSession();
      queryClient.clear();
      // After the session is cleared, so other tabs find it already gone
      broadcastLogout();
      router.replace("/login");
    },
  });
}
