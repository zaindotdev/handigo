"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CircleAlert, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpdateAccountMutation, type AuthUser } from "@/mutations/auth";

export function AccountSettingsForm({ user }: { user: AuthUser }) {
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [email, setEmail] = useState(user.email);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      UpdateAccountMutation({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
      }),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Could not update your account.");
        return;
      }
      setError(null);
      setFirstName(result.data.firstName);
      setLastName(result.data.lastName);
      setEmail(result.data.email);
      toast.success(
        result.data.email !== user.email
          ? "Account updated. Check your new email to verify it."
          : "Account information updated.",
      );
      void queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  return (
    <Card>
      <CardHeader>
        <h2 className="font-heading text-h3 font-semibold">
          Account information
        </h2>
        <p className="text-sm text-muted-foreground">
          Your name and sign-in email are shared across Handigo.
        </p>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            mutation.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input
                id="firstName"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last name</Label>
              <Input
                id="lastName"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {user.role.toLowerCase()} account · Signed in with{" "}
            {user.authProvider.toLowerCase()}
          </p>
          {error && (
            <Alert variant="destructive">
              <CircleAlert className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" isDisabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" />}
            Save account
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
