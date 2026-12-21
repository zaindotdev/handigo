import { LinkButton } from "@/components/ui/button";
import { UserRound } from "lucide-react";

const UpdateAccountPage = () => {
  return (
    <main className="mx-auto w-full max-w-7xl grid min-h-dvh place-items-center bg-background px-4 py-16">
      <section className="max-w-[440px] rounded-xl border border-border bg-surface p-6 text-center sm:p-8">
        <UserRound aria-hidden="true" className="mx-auto size-10 text-primary" />
        <h1 className="mt-5 font-heading text-h1 font-semibold">Your account details</h1>
        <p className="mt-4 text-muted-foreground">
          Open your dashboard, then choose Profile to update your account and address.
        </p>
        <LinkButton href="/login" className="mt-6">
          Log in to continue
        </LinkButton>
      </section>
    </main>
  );
};

export default UpdateAccountPage;
