// app/(auth)/login/page.tsx
"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CircleAlert } from "lucide-react";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { LoginMutation, type LoginValues, GetMeQuery } from "@/mutations/auth";
import { getSession } from "@/lib/session";
import { homeForRole, isAllowedRouteForRole } from "@/lib/role-routing";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { AuthShell, authInputClass } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isSafeRedirect = (path: string) =>
  path.startsWith("/") && !path.startsWith("//");

const LoginPageContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "";
  const oauthError = searchParams.get("oauthError");
  const oauthErrorMessage =
    oauthError === "cancelled"
      ? "Social login was cancelled."
      : oauthError === "account_exists"
        ? "This Handigo account is already linked to another account from that provider."
        : oauthError === "no_account"
          ? "No account is linked to that social profile. Create an account first."
          : oauthError === "email_required"
            ? "Your social account must share an email address to continue."
            : oauthError
              ? "Social login failed. Please try again."
              : null;

  const { data: user } = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
    retry: false,
    enabled: Boolean(getSession()),
  });

  useEffect(() => {
    if (!user || !user.success) return;

    if (!user.data.hadOnboarded) {
      router.replace(`/onboarding?role=${encodeURIComponent(user.data.role)}`);
      return;
    }

    const target =
      redirect &&
      isSafeRedirect(redirect) &&
      isAllowedRouteForRole(redirect, user.data.role)
        ? redirect
        : homeForRole(user.data.role);

    router.replace(target);
  }, [user, redirect, router]);

  const form = useForm({
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    } as LoginValues,
    onSubmit: async ({ value }) => {
      const result = await LoginMutation(value);

      if (!result.success) {
        toast.error(
          result.errors.form?.[0] ?? "Login failed. Please try again.",
        );
        return;
      }

      const target =
        redirect &&
        isSafeRedirect(redirect) &&
        isAllowedRouteForRole(redirect, result.data.user.role)
          ? redirect
          : homeForRole(result.data.user.role);
      toast.success("Welcome back.");
      router.replace(target);
    },
  });

  return (
    <AuthShell
      title="Log in to Handigo"
      description="Pick up where you left off."
      words={[
        { text: "Welcome", color: "text-white" },
        { text: "back.", color: "text-brand-lime" },
      ]}
      blurb="Your jobs, offers and messages, all in one place."
      footer={
        <p className="text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary-hover"
          >
            Create an account
          </Link>
        </p>
      }
    >
      {oauthErrorMessage && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-2xl border border-danger bg-danger-soft px-4 py-3 text-sm text-danger-strong"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {oauthErrorMessage}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          form.handleSubmit();
        }}
      >
        <FieldSet>
          <FieldGroup className="gap-4">
            <form.Field
              name="email"
              validators={{
                onBlur: ({ value }) => {
                  if (!value) return "Email is required.";
                  if (!EMAIL_RE.test(value))
                    return "Enter a valid email address.";
                  return undefined;
                },
              }}
            >
              {(field) => {
                const errors = field.state.meta.errors.filter(Boolean);
                return (
                  <Field
                    className="gap-2"
                    data-invalid={errors.length > 0 || undefined}
                  >
                    <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={field.state.value}
                      aria-invalid={errors.length > 0}
                      aria-describedby={
                        errors.length > 0 ? `${field.name}-error` : undefined
                      }
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className={authInputClass}
                    />
                    {errors.length > 0 && (
                      <FieldError id={`${field.name}-error`}>
                        {errors[0]}
                      </FieldError>
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field
              name="password"
              validators={{
                onBlur: ({ value }) => {
                  if (!value) return "Password is required.";
                  if (value.length < 8)
                    return "Password must be at least 8 characters.";
                  return undefined;
                },
              }}
            >
              {(field) => {
                const errors = field.state.meta.errors.filter(Boolean);
                return (
                  <Field
                    className="gap-2"
                    data-invalid={errors.length > 0 || undefined}
                  >
                    <div className="flex items-center justify-between">
                      <FieldLabel htmlFor={field.name}>Password</FieldLabel>
                      <Link
                        href="/forgot-password"
                        className="py-1 text-small text-muted-foreground transition-colors hover:text-primary"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <PasswordInput
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      autoComplete="current-password"
                      invalid={errors.length > 0}
                      describedBy={
                        errors.length > 0 ? `${field.name}-error` : undefined
                      }
                      onBlur={field.handleBlur}
                      onChange={field.handleChange}
                    />
                    {errors.length > 0 && (
                      <FieldError id={`${field.name}-error`}>
                        {errors[0]}
                      </FieldError>
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="rememberMe">
              {(field) => (
                <Field orientation="horizontal" className="gap-3">
                  <Switch
                    id={field.name}
                    isSelected={field.state.value}
                    onChange={(checked) => field.handleChange(checked)}
                  />
                  <FieldLabel htmlFor={field.name} className="font-normal">
                    Keep me logged in
                  </FieldLabel>
                </Field>
              )}
            </form.Field>

            <form.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
            >
              {([canSubmit, isSubmitting]) => (
                <Button
                  type="submit"
                  size="lg"
                  className="w-full rounded-full"
                  isDisabled={!canSubmit || isSubmitting}
                >
                  {isSubmitting ? "Logging in…" : "Log in"}
                </Button>
              )}
            </form.Subscribe>

            <FieldSeparator>or continue with</FieldSeparator>

            <SocialAuthButtons intent="login" redirect={redirect} />
          </FieldGroup>
        </FieldSet>
      </form>
    </AuthShell>
  );
};

const LoginPage = () => (
  <Suspense fallback={null}>
    <LoginPageContent />
  </Suspense>
);

export default LoginPage;