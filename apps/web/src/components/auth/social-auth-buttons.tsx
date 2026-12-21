"use client";

import type { ComponentProps } from "react";
import { toast } from "sonner";
import { LinkButton } from "@/components/ui/button";

interface SocialAuthButtonsProps {
  intent: "login" | "register";
  role?: "CUSTOMER" | "TECHNICIAN";
  redirect?: string;
  termsAccepted?: boolean;
  ageConfirmed?: boolean;
}

const PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:8000/api/v1";

function socialAuthUrl(
  provider: "apple" | "google" | "facebook",
  intent: "login" | "register",
  role: "CUSTOMER" | "TECHNICIAN",
  redirect: string,
  termsAccepted: boolean,
  ageConfirmed: boolean,
) {
  const query = new URLSearchParams({
    intent,
    role,
    acceptTerms: String(termsAccepted),
    ageConfirmed: String(ageConfirmed),
  });
  if (redirect.startsWith("/") && !redirect.startsWith("//")) {
    query.set("redirect", redirect);
  }
  return `${PUBLIC_API_URL}/auth/oauth/${provider}?${query.toString()}`;
}

export function SocialAuthButtons({
  intent,
  role = "CUSTOMER",
  redirect = "",
  termsAccepted = true,
  ageConfirmed = true,
}: SocialAuthButtonsProps) {
  const handleClick: NonNullable<
    ComponentProps<typeof LinkButton>["onClick"]
  > = (event) => {
    if (intent !== "register" || (termsAccepted && ageConfirmed)) return;

    event.preventDefault();
    toast.warning(
      !termsAccepted
        ? "Accept the Terms and Privacy Policy to continue."
        : "Confirm that you are at least 18 years old to continue.",
      {
        style: {
          borderRadius: 0,
        },
        closeButton: false,
      },
    );
    const checkbox = document.getElementById(
      termsAccepted ? "ageConfirmed" : "acceptTerms",
    );
    checkbox?.scrollIntoView({ behavior: "smooth", block: "center" });
    checkbox?.focus();
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <LinkButton
        href={socialAuthUrl(
          "apple",
          intent,
          role,
          redirect,
          termsAccepted,
          ageConfirmed,
        )}
        variant="secondary"
        onClick={handleClick}
      >
        <span aria-hidden="true" className="size-4 text-foreground">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.79 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.09ZM12.03 7.25C11.88 5.02 13.69 3.18 15.77 3c.29 2.58-2.34 4.5-3.74 4.25Z" />
          </svg>
        </span>
        Apple
      </LinkButton>
      <LinkButton
        href={socialAuthUrl(
          "google",
          intent,
          role,
          redirect,
          termsAccepted,
          ageConfirmed,
        )}
        variant="outline"
        onClick={handleClick}
      >
        <span aria-hidden="true" className="text-sm normal-case">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640">
            <path d="M564 325.8C564 467.3 467.1 568 324 568C186.8 568 76 457.2 76 320C76 182.8 186.8 72 324 72C390.8 72 447 96.5 490.3 136.9L422.8 201.8C334.5 116.6 170.3 180.6 170.3 320C170.3 406.5 239.4 476.6 324 476.6C422.2 476.6 459 406.2 464.8 369.7L324 369.7L324 284.4L560.1 284.4C562.4 297.1 564 309.3 564 325.8z" />
          </svg>
        </span>
        Google
      </LinkButton>
      <LinkButton
        href={socialAuthUrl(
          "facebook",
          intent,
          role,
          redirect,
          termsAccepted,
          ageConfirmed,
        )}
        variant="outline"
        onClick={handleClick}
      >
        <span
          aria-hidden="true"
          className="text-sm normal-case text-info-strong"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640">
            <path d="M240 363.3L240 576L356 576L356 363.3L442.5 363.3L460.5 265.5L356 265.5L356 230.9C356 179.2 376.3 159.4 428.7 159.4C445 159.4 458.1 159.8 465.7 160.6L465.7 71.9C451.4 68 416.4 64 396.2 64C289.3 64 240 114.5 240 223.4L240 265.5L174 265.5L174 363.3L240 363.3z" />
          </svg>
        </span>
        Facebook
      </LinkButton>
    </div>
  );
}
