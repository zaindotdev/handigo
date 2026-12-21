"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LogoutMutation } from "@/mutations/auth";

export function LogoutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: LogoutMutation,
    onSuccess: (result) => {
      queryClient.clear();
      if (result.success) {
        toast.success("You have been signed out.");
      } else {
        toast.error("Signed out locally. The server session could not be closed.");
      }
      router.replace("/login");
    },
  });

  return (
    <Button
      type="button"
      variant="destructive"
      isDisabled={logout.isPending}
      onPress={() => logout.mutate()}
    >
      {logout.isPending ? <Loader2 className="animate-spin" /> : <LogOut />}
      {logout.isPending ? "Signing out" : "Sign out"}
    </Button>
  );
}
