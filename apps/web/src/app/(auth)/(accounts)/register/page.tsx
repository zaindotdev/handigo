"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { RegisterMutation, type RegisterValues } from "@/mutations/auth";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { AuthShell, authInputClass } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLES = [
  { value: "CUSTOMER", label: "I need a pro" },
  { value: "TECHNICIAN", label: "I am a pro" },
] as const;

const RegisterPage = () => {
  const router = useRouter();

  const form = useForm({
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "CUSTOMER",
      acceptTerms: false,
      ageConfirmed: false,
    } as RegisterValues,
     onSubmit: async ({ value }) => {
      const result = await RegisterMutation(value);

      if (!result.success) {
        toast.error(
          result.errors.form?.[0] ?? "Could not create your account. Try again.",
        );
        return;
      }

      toast.success("Account created. Check your email to verify it.");
      router.push("/verify-email?email=" + encodeURIComponent(value.email));
    },
  });

  return (
    <AuthShell
      title="Create your account"
      description="Two minutes to set up. Free to join."
      words={[
        { text: "Join", color: "text-white" },
        { text: "Handigo.", color: "text-brand-lime" },
      ]}
      blurb="Hire verified pros, or win your next job one project at a time."
      footer={
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary-hover"
          >
            Log in
          </Link>
        </p>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          form.handleSubmit();
        }}
      >
        <FieldSet>
          <FieldGroup className="gap-5">
            {/* Role, sliding segmented control */}
            <form.Field name="role">
              {(field) => (
                <Field>
                  <FieldLabel>I&apos;m signing up as</FieldLabel>
                  <div
                    role="radiogroup"
                    aria-label="Account type"
                    className="relative grid grid-cols-2 rounded-full bg-foreground/5 p-1"
                  >
                    {ROLES.map((option) => {
                      const active = field.state.value === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => field.handleChange(option.value)}
                          className={`relative inline-flex min-h-11 items-center justify-center rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            active
                              ? "text-primary-foreground"
                              : "text-foreground/70 hover:text-foreground"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="role-pill"
                              className="absolute inset-0 rounded-full bg-primary"
                              transition={{
                                type: "spring",
                                stiffness: 500,
                                damping: 38,
                              }}
                            />
                          )}
                          <span className="relative">{option.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </Field>
              )}
            </form.Field>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <form.Field
                name="firstName"
                validators={{
                  onBlur: ({ value }) =>
                    value.trim() ? undefined : "First name is required.",
                }}
              >
                {(field) => {
                  const errors = field.state.meta.errors.filter(Boolean);
                  return (
                    <Field data-invalid={errors.length > 0 || undefined}>
                      <FieldLabel htmlFor={field.name}>First name</FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        type="text"
                        autoComplete="given-name"
                        placeholder="First name"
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
                name="lastName"
                validators={{
                  onBlur: ({ value }) =>
                    value.trim() ? undefined : "Last name is required.",
                }}
              >
                {(field) => {
                  const errors = field.state.meta.errors.filter(Boolean);
                  return (
                    <Field data-invalid={errors.length > 0 || undefined}>
                      <FieldLabel htmlFor={field.name}>Last name</FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        type="text"
                        autoComplete="family-name"
                        placeholder="Last name"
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
            </div>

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
                  <Field data-invalid={errors.length > 0 || undefined}>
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

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
                    <Field data-invalid={errors.length > 0 || undefined}>
                      <FieldLabel htmlFor={field.name}>Password</FieldLabel>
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

              <form.Field
                name="confirmPassword"
                validators={{
                  onChangeListenTo: ["password"],
                  onChange: ({ value, fieldApi }) => {
                    if (
                      value &&
                      value !== fieldApi.form.getFieldValue("password")
                    )
                      return "Passwords don't match.";
                    return undefined;
                  },
                  onSubmit: ({ value, fieldApi }) => {
                    if (!value) return "Confirm your password.";
                    if (value !== fieldApi.form.getFieldValue("password"))
                      return "Passwords don't match.";
                    return undefined;
                  },
                }}
              >
                {(field) => {
                  const errors = field.state.meta.errors.filter(Boolean);
                  return (
                    <Field data-invalid={errors.length > 0 || undefined}>
                      <FieldLabel htmlFor={field.name}>
                        Confirm password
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
            </div>
            <FieldDescription className="-mt-2 text-xs">
              Use at least 8 characters.
            </FieldDescription>

            <div className="flex flex-col gap-3 border-t border-border pt-5">
              <form.Field
                name="ageConfirmed"
                validators={{
                  onChange: ({ value }) =>
                    value
                      ? undefined
                      : "You must confirm that you are at least 18 years old.",
                }}
              >
                {(field) => {
                  const errors = field.state.meta.errors.filter(Boolean);
                  return (
                    <div>
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id={field.name}
                          isSelected={field.state.value}
                          onChange={(checked: boolean) =>
                            field.handleChange(checked)
                          }
                          aria-describedby={
                            errors.length > 0
                              ? `${field.name}-error`
                              : undefined
                          }
                        />
                        <FieldLabel
                          htmlFor={field.name}
                          className="pt-0.5 text-sm font-normal leading-6 text-foreground"
                        >
                          I confirm that I am at least 18 years old.
                        </FieldLabel>
                      </div>
                      {errors.length > 0 && (
                        <FieldError
                          id={`${field.name}-error`}
                          className="mt-1 ps-9 text-xs text-red-500"
                        >
                          {errors[0]}
                        </FieldError>
                      )}
                    </div>
                  );
                }}
              </form.Field>

              <form.Field
                name="acceptTerms"
                validators={{
                  onChange: ({ value }) =>
                    value
                      ? undefined
                      : "You must accept the terms to continue.",
                }}
              >
                {(field) => {
                  const errors = field.state.meta.errors.filter(Boolean);
                  return (
                    <div>
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id={field.name}
                          isSelected={field.state.value}
                          onChange={(checked: boolean) =>
                            field.handleChange(checked)
                          }
                          aria-describedby={
                            errors.length > 0
                              ? `${field.name}-error`
                              : undefined
                          }
                        />
                        <FieldLabel
                          htmlFor={field.name}
                          className="pt-0.5 text-sm font-normal leading-6 text-foreground"
                        >
                          I agree to the{" "}
                          <Link
                            href="/terms"
                            className="underline underline-offset-4 hover:text-primary"
                          >
                            Terms
                          </Link>{" "}
                          and{" "}
                          <Link
                            href="/privacy"
                            className="underline underline-offset-4 hover:text-primary"
                          >
                            Privacy Policy
                          </Link>
                        </FieldLabel>
                      </div>
                      {errors.length > 0 && (
                        <FieldError
                          id={`${field.name}-error`}
                          className="mt-1 ps-9 text-xs text-red-500"
                        >
                          {errors[0]}
                        </FieldError>
                      )}
                    </div>
                  );
                }}
              </form.Field>
            </div>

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
                  {isSubmitting ? "Creating account…" : "Create account"}
                </Button>
              )}
            </form.Subscribe>

            <FieldSeparator>or sign up with</FieldSeparator>

            <form.Subscribe
              selector={(state) =>
                [
                  state.values.role,
                  state.values.acceptTerms,
                  state.values.ageConfirmed,
                ] as const
              }
            >
              {([role, acceptTerms, ageConfirmed]) => (
                <SocialAuthButtons
                  intent="register"
                  role={role}
                  termsAccepted={acceptTerms}
                  ageConfirmed={ageConfirmed}
                />
              )}
            </form.Subscribe>
          </FieldGroup>
        </FieldSet>
      </form>
    </AuthShell>
  );
};

export default RegisterPage;
