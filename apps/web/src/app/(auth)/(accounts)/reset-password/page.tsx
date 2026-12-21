// app/(auth)/reset-password/page.tsx
"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { CircleAlert } from "lucide-react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Button, LinkButton } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";

type ResetPasswordValues = {
  password: string;
  confirmPassword: string;
};

const ResetPasswordPageContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const form = useForm({
    defaultValues: {
      password: "",
      confirmPassword: "",
    } as ResetPasswordValues,
    onSubmit: async () => {
      router.push("/login");
    },
  });

  if (!token) {
    return (
      <AuthShell
        title="This reset link is invalid"
        description="It may have expired, or already been used. Request a new one to continue."
        words={[
          { text: "Link", color: "text-white" },
          { text: "expired.", color: "text-brand-lime" },
        ]}
        blurb="No stress. A fresh link takes seconds."
      >
        <div className="flex flex-col items-start gap-4">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft">
            <CircleAlert
              className="size-6 text-primary-hover"
              strokeWidth={1.75}
            />
          </span>
          <LinkButton
            href="/forgot-password"
            size="lg"
            className="rounded-full"
          >
            Request a new link
          </LinkButton>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Set a new password"
      description="Choose something you have not used before."
      words={[
        { text: "New", color: "text-white" },
        { text: "start.", color: "text-brand-lime" },
      ]}
      blurb="One more step and you are back in."
    >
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
                    <FieldLabel htmlFor={field.name}>New password</FieldLabel>
                    <PasswordInput
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      autoComplete="new-password"
                      invalid={errors.length > 0}
                      describedBy={
                        errors.length > 0 ? `${field.name}-error` : undefined
                      }
                      onBlur={field.handleBlur}
                      onChange={field.handleChange}
                    />
                    {errors.length > 0 ? (
                      <FieldError id={`${field.name}-error`}>
                        {errors[0]}
                      </FieldError>
                    ) : (
                      <FieldDescription>At least 8 characters.</FieldDescription>
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field
              name="confirmPassword"
              validators={{
                onBlurListenTo: ["password"],
                onBlur: ({ value, fieldApi }) => {
                  if (!value) return "Confirm your new password.";
                  if (value !== fieldApi.form.getFieldValue("password"))
                    return "Passwords don't match.";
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
                    <FieldLabel htmlFor={field.name}>
                      Confirm new password
                    </FieldLabel>
                    <PasswordInput
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      autoComplete="new-password"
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
                  {isSubmitting ? "Updating…" : "Update password"}
                </Button>
              )}
            </form.Subscribe>
          </FieldGroup>
        </FieldSet>
      </form>
    </AuthShell>
  );
};

const ResetPasswordPage = () => (
  <Suspense fallback={null}>
    <ResetPasswordPageContent />
  </Suspense>
);

export default ResetPasswordPage;