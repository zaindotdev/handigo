"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu, User2, X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { getSession, SESSION_CHANGED_EVENT, type Session } from "@/lib/session";
import { GetMeQuery } from "@/mutations/auth";

const EASE = [0.22, 1, 0.36, 1] as const;

// Fraction of total page scroll over which the header finishes shrinking
const SCROLL_RANGE = 0.04;
const MAX_WIDTH_TOP = 1600;
const MAX_WIDTH_SCROLLED = 1152;

const NAV_LINKS = [
  { label: "Find a pro", href: "/c/professionals" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Become a Pro", href: "/register", guestOnly: true },
  { label: "Safety", href: "/safety" },
  { label: "Blog", href: "/blog" },
];

const MOBILE_SECONDARY = [
  { label: "About", href: "/about" },
  { label: "Help center", href: "/help" },
  { label: "Contact", href: "/contact" },
];

export function SiteHeader() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    mass: 0.4,
  });

  const maxWidth = useTransform(
    progress,
    [0, SCROLL_RANGE],
    [MAX_WIDTH_TOP, MAX_WIDTH_SCROLLED],
  );
  const scrolledOpacity = useTransform(progress, [0, SCROLL_RANGE], [0, 1]);

  useEffect(() => {
    const syncSession = () => setSession(getSession());

    syncSession();
    window.addEventListener(SESSION_CHANGED_EVENT, syncSession);

    return () => window.removeEventListener(SESSION_CHANGED_EVENT, syncSession);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const { data: me } = useQuery({
    queryKey: ["auth-me"],
    queryFn: GetMeQuery,
    enabled: Boolean(session),
  });

  const dashboardHref =
    me?.success && me.data.role === "CUSTOMER"
      ? "/c/feed"
      : me?.success && me.data.role === "TECHNICIAN"
        ? "/t/dashboard"
        : me?.success && me.data.role === "ADMIN"
          ? "/a"
          : "/login";

  const profileHref =
    me?.success && me.data.role === "CUSTOMER"
      ? "/c/profile"
      : me?.success && me.data.role === "TECHNICIAN"
        ? "/t/profile"
        : dashboardHref;

  const desktopLinks = NAV_LINKS.filter((l) => !(l.guestOnly && session));

  const mobileLinks = [
    ...desktopLinks,
    { label: session ? "Your dashboard" : "Log in", href: dashboardHref },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <header className="pointer-events-none fixed top-0 z-40 w-full px-3 pt-3 sm:px-4">
        <motion.div
          style={{ maxWidth }}
          className="pointer-events-auto relative mx-auto flex h-14 w-full items-center justify-between rounded-full ps-5 pe-2 sm:h-16 sm:ps-7"
        >
          {/* Base glass layer */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 rounded-full border border-border/60 bg-background/70 shadow-sm backdrop-blur-xl"
          />
          {/* Scrolled layer, driven by scroll progress */}
          <motion.div
            aria-hidden
            style={{ opacity: scrolledOpacity }}
            className="absolute inset-0 -z-10 rounded-full border border-border bg-background/85 shadow-lg"
          />

          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/"
              className="flex min-h-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-display text-xl font-extrabold tracking-[-.04em] text-foreground">
                Handigo<span className="text-primary">.</span>
              </span>
            </Link>
          </motion.div>

          <nav
            aria-label="Main navigation"
            onMouseLeave={() => setHovered(null)}
            className="absolute left-1/2 hidden w-max -translate-x-1/2 items-center gap-1 whitespace-nowrap md:flex"
          >
            {desktopLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onMouseEnter={() => setHovered(link.href)}
                onFocus={() => setHovered(link.href)}
                onBlur={() => setHovered(null)}
                className="relative inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-small font-medium text-foreground/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:px-4"
              >
                {hovered === link.href && (
                  <motion.span
                    layoutId="nav-hover-pill"
                    className="absolute inset-0 rounded-full bg-foreground/5"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  />
                )}
                <span className="relative">{link.label}</span>
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <motion.button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              onClick={() => setMenuOpen((open) => !open)}
              whileHover={{ backgroundColor: "rgba(127,127,127,0.12)" }}
              whileTap={{ scale: 0.9 }}
              className="inline-flex size-11 items-center justify-center rounded-full text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            >
              <Menu aria-hidden="true" />
            </motion.button>

            {session ? (
              <motion.button
                type="button"
                onClick={() => router.push(profileHref)}
                aria-label="Your profile"
                whileHover={{ backgroundColor: "rgba(127,127,127,0.12)" }}
                whileTap={{ scale: 0.9 }}
                className="hidden size-11 items-center justify-center rounded-full text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
              >
                <User2 size={24} />
              </motion.button>
            ) : (
              <motion.button
                type="button"
                onClick={() => router.push("/login")}
                whileHover={{ backgroundColor: "rgba(127,127,127,0.12)" }}
                whileTap={{ scale: 0.95 }}
                className="hidden min-h-11 whitespace-nowrap rounded-full px-4 font-sans text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex md:items-center"
              >
                Log in
              </motion.button>
            )}
            <motion.button
              type="button"
              onClick={() => router.push(session ? dashboardHref : "/register")}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
              className="hidden min-h-11 whitespace-nowrap rounded-full bg-primary px-4 font-sans text-sm text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6 md:inline-flex md:items-center"
            >
              {session ? "Dashboard" : "Get started"}
            </motion.button>
          </div>
        </motion.div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              id="mobile-navigation"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.5, ease: EASE }}
              className="pointer-events-auto fixed inset-0 z-50 bg-brand-paper md:hidden"
              aria-label="Mobile navigation menu"
            >
              <div className="flex h-full flex-col items-end overflow-y-auto px-6 pb-10 pt-6 sm:px-10">
                <motion.button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setMenuOpen(false)}
                  initial={{ x: 40, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: 40, opacity: 0 }}
                  whileHover={{ rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ duration: 0.45, delay: 0.12, ease: EASE }}
                  className="inline-flex size-11 items-center justify-center rounded-full bg-brand-star text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X aria-hidden="true" />
                </motion.button>

                <motion.p
                  initial={{ x: 80, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: 80, opacity: 0 }}
                  transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
                  className="mt-10 max-w-sm text-right font-display text-5xl font-extrabold leading-[.9] tracking-[-.05em] text-brand-ink"
                >
                  Explore
                  <br />
                  Handigo
                </motion.p>

                <nav
                  aria-label="Mobile navigation"
                  className="mt-12 flex flex-col items-end gap-3"
                >
                  {mobileLinks.map((link, index) => (
                    <motion.div
                      key={link.href + link.label}
                      initial={{ x: 80, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      exit={{ x: 80, opacity: 0 }}
                      whileHover={{ x: -6 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{
                        duration: 0.5,
                        delay: 0.24 + index * 0.07,
                        ease: EASE,
                      }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className="block text-right font-display text-3xl font-extrabold tracking-[-.04em] text-brand-ink hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {link.label}
                      </Link>
                    </motion.div>
                  ))}
                </nav>

                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 20, opacity: 0 }}
                  transition={{
                    duration: 0.5,
                    delay: 0.3 + mobileLinks.length * 0.07,
                    ease: EASE,
                  }}
                  className="mt-auto flex flex-wrap justify-end gap-x-5 gap-y-1 border-t border-brand-ink/15 pt-6"
                >
                  {MOBILE_SECONDARY.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex min-h-11 items-center text-base font-medium text-brand-ink/70 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {link.label}
                    </Link>
                  ))}
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </MotionConfig>
  );
}