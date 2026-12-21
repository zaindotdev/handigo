import React from "react";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { OnboardingClient } from "./client";

const OnboardingPage = () => {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading onboarding…
        </div>
      }
    >
      <OnboardingClient />
    </Suspense>
  );
};

export default OnboardingPage;
