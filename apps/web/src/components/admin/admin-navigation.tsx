"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Gavel,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button, LinkButton } from "@/components/ui/button";
import { LogoutMutation } from "@/mutations/auth";

const links = [
  { href: "/a", label: "Overview", icon: BarChart3 },
  { href: "/a/disputes", label: "Disputes", icon: Gavel },
  { href: "/a/verifications", label: "Verifications", icon: ShieldCheck },
  { href: "/a/users", label: "Users", icon: Users },
];

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function Logo() {
  return (
    <Link
      href="/"
      className="rounded-sm font-heading text-xl font-extrabold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      Handigo<span className="text-primary">.</span>
    </Link>
  );
}

function NavLinks({ pathname }: { pathname: string }) {
  return (
    <>
      {links.map(({ href, label, icon: Icon }) => {
        const active =
          pathname === href ||
          (href !== "/a" && pathname.startsWith(`${href}/`));
        return (
          <LinkButton
            className={`w-full justify-start gap-4 px-4 text-small ${active ? "bg-primary-soft text-primary" : ""}`}
            aria-current={active ? "page" : undefined}
            href={href}
            key={href}
            variant="ghost"
          >
            <Icon aria-hidden="true" className="size-5" /> {label}
          </LinkButton>
        );
      })}
    </>
  );
}

export function AdminNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const open = openPathname === pathname;
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  const signOut = useCallback(async () => {
    await LogoutMutation();
    router.replace("/login");
  }, [router]);

  // Lock page scroll and handle Escape while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenPathname(null);
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Move focus into the drawer on open, back to the menu button on close.
  useEffect(() => {
    if (open) {
      closeRef.current?.focus();
    } else if (wasOpen.current) {
      document.getElementById("admin-menu-trigger")?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  // Close the drawer if the viewport grows to the desktop layout.
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    function onChange(event: MediaQueryListEvent) {
      if (event.matches) setOpenPathname(null);
    }
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function trapFocus(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab" || !drawerRef.current) return;
    const items = Array.from(
      drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-border bg-sidebar lg:flex">
        <div className="flex h-20 items-center justify-between border-b border-border px-5">
          <Logo />
          <ThemeToggle />
        </div>
        <nav
          aria-label="Admin navigation"
          className="flex flex-1 flex-col gap-1 p-3"
        >
          <NavLinks pathname={pathname} />
        </nav>
        <div className="border-t border-border p-3">
          <Button
            variant="ghost"
            className="w-full cursor-pointer justify-start gap-4 px-4 py-4 text-sm font-medium"
            onPress={signOut}
          >
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-sidebar px-3 lg:hidden">
        <div className="flex items-center gap-2">
          <Button
            id="admin-menu-trigger"
            variant="ghost"
            size="icon"
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="admin-mobile-drawer"
            onPress={() => setOpenPathname(pathname)}
          >
            <Menu className="size-5" />
          </Button>
          <Logo />
        </div>
        <ThemeToggle />
      </header>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`}
        aria-hidden={!open}
      >
        <div
          onClick={() => setOpenPathname(null)}
          className={`absolute inset-0 bg-black/55 transition-opacity duration-200 motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          ref={drawerRef}
          id="admin-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
          onKeyDown={trapFocus}
          className={`absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col border-e border-border bg-sidebar shadow-lg transition-transform duration-200 motion-reduce:transition-none ${
            open
              ? "translate-x-0"
              : "-translate-x-full rtl:translate-x-full"
          } ${open ? "" : "invisible"}`}
        >
          <div className="flex h-16 items-center justify-between border-b border-border px-4">
            <Logo />
            <Button
              ref={closeRef}
              variant="ghost"
              size="icon"
              aria-label="Close menu"
              onPress={() => setOpenPathname(null)}
            >
              <X className="size-5" />
            </Button>
          </div>
          <nav
            aria-label="Admin navigation"
            className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
          >
            <NavLinks pathname={pathname} />
          </nav>
          <div className="border-t border-border p-3">
            <Button
              variant="ghost"
              className="w-full cursor-pointer justify-start gap-4 px-4 py-4 text-sm font-medium"
              onPress={signOut}
            >
              <LogOut className="size-4" /> Sign out
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}