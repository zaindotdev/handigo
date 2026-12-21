import { useLogout } from "@/hooks/use-logout";
import { cancelAccountDeletion, requestAccountDeletion } from "@/mutations/auth";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { CircleAlert, Loader2 } from "lucide-react";
import { Dialog, DialogHeader, DialogDescription, DialogFooter, DialogTitle,  } from "../ui/dialog";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { Alert, AlertDescription } from "../ui/alert";



const dateFormat = new Intl.DateTimeFormat("en-PK", { dateStyle: "long" });


export function DangerZone({
  scheduledFor,
  onScheduled,
  onCancelled,
}: {
  scheduledFor: string | null;
  onScheduled: (date: string) => void;
  onCancelled: () => void;
}) {
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const requestMutation = useMutation({
    mutationFn: () => requestAccountDeletion({ confirmation: confirmText }),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.errors.form?.[0] ?? "Could not schedule deletion.");
        return;
      }
      onScheduled(result.data.scheduledFor);
      toast.success("Account deletion scheduled.");
      setOpen(false);
      // Logs out here and in every other open tab
      logout.mutate();
    },
    onError: () => setError("Could not schedule deletion."),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelAccountDeletion(),
    onSuccess: (result) => {
      if (!result.success) {
        toast.error(result.errors.form?.[0] ?? "Could not cancel deletion.");
        return;
      }
      onCancelled();
      toast.success("Account deletion cancelled.");
    },
  });

  return (
    <section
      aria-labelledby="danger-heading"
      className="rounded-3xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6"
    >
      <h2
        id="danger-heading"
        className="font-heading text-xl font-semibold tracking-[-.01em] text-destructive"
      >
        Danger zone
      </h2>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-sm leading-6 text-foreground/75">
          {scheduledFor
            ? `Scheduled for deletion on ${dateFormat.format(new Date(scheduledFor))}. Cancel before then to keep your account.`
            : "Removes your profile, addresses and job history after a waiting period. You can cancel before it ends."}
        </p>
        {scheduledFor ? (
          <Button
            variant="outline"
            className="shrink-0 rounded-full"
            isDisabled={cancelMutation.isPending}
            onPress={() => cancelMutation.mutate()}
          >
            {cancelMutation.isPending && (
              <Loader2 className="size-4 animate-spin" />
            )}
            Cancel deletion
          </Button>
        ) : (
          <Button
            className="shrink-0 rounded-full bg-destructive text-white hover:bg-destructive/90"
            onPress={() => {
              setConfirmText("");
              setError(null);
              setOpen(true);
            }}
          >
            Delete account
          </Button>
        )}
      </div>

      <Dialog isOpen={open} onOpenChange={setOpen}>
        <div>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              Your account will be scheduled for permanent deletion and you
              will be logged out. Type DELETE to confirm.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (confirmText !== "DELETE") return;
              setError(null);
              requestMutation.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="delete-confirm">Confirmation</Label>
              <Input
                id="delete-confirm"
                autoComplete="off"
                placeholder="DELETE"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
              />
            </div>
            {error && (
              <Alert variant="destructive">
                <CircleAlert className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onPress={() => setOpen(false)}
              >
                Keep my account
              </Button>
              <Button
                type="submit"
                className="bg-destructive text-white hover:bg-destructive/90"
                isDisabled={
                  confirmText !== "DELETE" || requestMutation.isPending
                }
              >
                {requestMutation.isPending && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Delete account
              </Button>
            </DialogFooter>
          </form>
        </div>
      </Dialog>
    </section>
  );
}
