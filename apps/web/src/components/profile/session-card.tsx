"use client";

import { Loader2, LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-logout";

export function SessionCard({ email }: { email?: string }) {
  const logout = useLogout();

  return (
    <section
      aria-labelledby="session-heading"
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground/5 text-foreground/70">
          <LogOut className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2
            id="session-heading"
            className="font-heading text-xl font-semibold tracking-[-.01em]"
          >
            Session
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {email ? `Signed in as ${email}` : "You are signed in."}
          </p>
        </div>
      </div>

      <Button
        variant="outline"
        className="shrink-0 gap-2 self-start sm:self-auto"
        isDisabled={logout.isPending}
        onPress={() => logout.mutate()}
      >
        {logout.isPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <LogOut className="size-4" aria-hidden />
        )}
        {logout.isPending ? "Logging out…" : "Log out"}
      </Button>
    </section>
  );
}