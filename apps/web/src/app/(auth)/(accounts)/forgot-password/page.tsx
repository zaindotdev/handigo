// app/(auth)/forgot-password/page.tsx
"use client";

import React, { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RequestPasswordResetMutation } from "@/mutations/auth";
import { AuthShell, authInputClass } from "@/components/auth/auth-shell";

type ForgotPasswordValues = { email: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EASE = [0.22, 1, 0.36, 1] as const;

const ForgotPasswordPage = () => {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm({
    defaultValues: { email: "" } as ForgotPasswordValues,
    onSubmit: async ({ value }) => {
      const result = await RequestPasswordResetMutation(value);
      if (!result.success) {
        const message =
          result.errors.form?.[0] ?? "Could not request a reset email.";
        setFormError(message);
        toast.error(message);
        return;
      }
      setFormError(null);
      setSubmittedEmail(value.email);
      toast.success("Password reset instructions requested.");
    },
  });

  return (
    <AuthShell
      title="Reset your password"
      description={
        submittedEmail
          ? undefined
          : "Enter the email linked to your account and we'll send you a reset link."
      }
      words={[
        { text: "Reset", color: "text-white" },
        { text: "it.", color: "text-brand-lime" },
      ]}
      blurb="It happens to everyone. You will be back in a minute."
      back={{ href: "/login", label: "Back to log in" }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {submittedEmail ? (
          <motion.div
            key="sent"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="flex flex-col items-start gap-4 rounded-3xl bg-brand-ink p-6 text-white"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
              <MailCheck className="size-6" strokeWidth={1.75} />
            </span>
            {formError && <p className="text-sm text-white/80">{formError}</p>}
            <p className="font-heading text-xl font-semibold leading-snug">
              If an account exists for{" "}
              <span className="text-brand-lime">{submittedEmail}</span>, a reset
              link is on its way.
            </p>
            <p className="text-sm text-white/65">
              Didn&apos;t get it?{" "}
              <button
                type="button"
                onClick={() => setSubmittedEmail(null)}
                className="cursor-pointer font-medium text-brand-lime underline underline-offset-4"
              >
                Try another email
              </button>
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.4, ease: EASE }}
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
                            errors.length > 0
                              ? `${field.name}-error`
                              : undefined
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
                      {isSubmitting ? "Sending link…" : "Send reset link"}
                    </Button>
                  )}
                </form.Subscribe>
              </FieldGroup>
            </FieldSet>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthShell>
  );
};

export default ForgotPasswordPage;