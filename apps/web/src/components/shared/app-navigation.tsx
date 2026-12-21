// components/navigations/app-navigation.tsx
"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  animate,
  AnimatePresence,
  LayoutGroup,
  motion,
  MotionConfig,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  useVelocity,
} from "motion/react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Analytics01Icon,
  ArrowLeft01Icon,
  Briefcase01Icon,
  CustomerSupportIcon,
  Home01Icon,
  Invoice01Icon,
  LegalHammerIcon,
  Logout01Icon,
  Message01Icon,
  SecurityCheckIcon,
  UnfoldMoreIcon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";

import { GetMeQuery } from "@/mutations/auth";
import { useLogout } from "@/hooks/use-logout";
import {
  getDisplayName,
  UserAvatar,
  type AvatarUser,
} from "@/components/shared/user-avatar";

const EASE = [0.22, 1, 0.36, 1] as const;
const STORAGE_KEY = "handigo:sidebar-collapsed";
const WIDTH_TRANSITION =
  "transition-[width,padding] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none";

// Tab bar geometry, in px
const BAR_H = 64;
const BAR_R = 28; // corner radius
const PAD = 28; // inner side padding, keeps the notch clear of the corners
const CIRCLE = 48; // floating circle diameter
const CIRCLE_TOP = -28; // circle top edge, relative to the bar
const RING = 5; // ring around the circle, in the bar's color
const NOTCH_R = CIRCLE / 2 + RING;
const CIRCLE_CENTER_Y = CIRCLE_TOP + CIRCLE / 2;

type SidebarUser = AvatarUser;

// ---------------------------------------------------------------------------
// Collapsed state, shared by the rail and the page content
// ---------------------------------------------------------------------------

type SidebarContextValue = { collapsed: boolean; toggle: () => void };

const SidebarContext = createContext<SidebarContextValue>({
  collapsed: false,
  toggle: () => {},
});

export const useSidebar = () => useContext(SidebarContext);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const toggle = () =>
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });

  return (
    <SidebarContext.Provider value={{ collapsed, toggle }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function SidebarInset({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <div
      className={`min-w-0 w-full pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-0 ${WIDTH_TRANSITION} ${
        collapsed ? "lg:ps-20" : "lg:ps-64"
      }`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Role configuration. This is the only place that differs between roles.
// ---------------------------------------------------------------------------

type Role = "CUSTOMER" | "TECHNICIAN" | "ADMIN";

type NavItem = {
  label: string;
  /** Shorter label for the mobile tab bar */
  shortLabel?: string;
  href: string;
  icon: IconSvgElement;
  isActive: (pathname: string) => boolean;
};

type MenuLink = { label: string; href: string; icon: IconSvgElement };

type RoleConfig = {
  roleLabel: string;
  ariaLabel: string;
  homeHref: string;
  items: NavItem[];
  /**
   * The last mobile tab. With an href it links to the profile page, and the
   * tab shows the user's avatar. Without one it opens the account menu.
   */
  account: { href?: string; isActive: (pathname: string) => boolean };
  menuLinks: MenuLink[];
};

const HELP_LINK: MenuLink = {
  label: "Help center",
  href: "/help",
  icon: CustomerSupportIcon,
};

const ROLE_CONFIG: Record<Role, RoleConfig> = {
  CUSTOMER: {
    roleLabel: "Customer",
    ariaLabel: "Customer navigation",
    homeHref: "/c/feed",
    items: [
      {
        label: "Home",
        href: "/c/feed",
        icon: Home01Icon,
        isActive: (p) => p === "/c/feed",
      },
      {
        label: "Your jobs",
        shortLabel: "Jobs",
        href: "/c/requests",
        icon: Briefcase01Icon,
        isActive: (p) => p.startsWith("/c/requests"),
      },
      {
        label: "Professionals",
        shortLabel: "Pros",
        href: "/c/professionals",
        icon: UserGroupIcon,
        isActive: (p) => p.startsWith("/c/professionals"),
      },
      {
        label: "Messages",
        shortLabel: "Chats",
        href: "/c/chats",
        icon: Message01Icon,
        isActive: (p) => p.startsWith("/c/chats") || p.startsWith("/chats"),
      },
    ],
    account: {
      href: "/c/profile",
      isActive: (p) =>
        p.startsWith("/c/profile") || p.startsWith("/c/addresses"),
    },
    menuLinks: [
      { label: "Profile", href: "/c/profile", icon: UserIcon },
      HELP_LINK,
    ],
  },

  TECHNICIAN: {
    roleLabel: "Professional",
    ariaLabel: "Professional navigation",
    homeHref: "/t/dashboard",
    items: [
      {
        label: "Home",
        href: "/t/dashboard",
        icon: Home01Icon,
        isActive: (p) => p === "/t/dashboard",
      },
      {
        label: "Jobs",
        href: "/t/service-requests",
        icon: Briefcase01Icon,
        isActive: (p) => p.startsWith("/t/service-requests"),
      },
      {
        label: "Messages",
        shortLabel: "Chats",
        href: "/t/chats",
        icon: Message01Icon,
        isActive: (p) => p.startsWith("/t/chats"),
      },
      {
        label: "Contracts",
        href: "/t/contracts",
        icon: Invoice01Icon,
        isActive: (p) => p.startsWith("/t/contracts"),
      },
    ],
    account: {
      href: "/t/profile",
      isActive: (p) => p.startsWith("/t/profile"),
    },
    menuLinks: [
      { label: "Profile", href: "/t/profile", icon: UserIcon },
      HELP_LINK,
    ],
  },

  ADMIN: {
    roleLabel: "Admin",
    ariaLabel: "Admin navigation",
    homeHref: "/a",
    items: [
      {
        label: "Overview",
        href: "/a",
        icon: Analytics01Icon,
        isActive: (p) => p === "/a",
      },
      {
        label: "Disputes",
        href: "/a/disputes",
        icon: LegalHammerIcon,
        isActive: (p) => p.startsWith("/a/disputes"),
      },
      {
        label: "Verifications",
        shortLabel: "Verify",
        href: "/a/verifications",
        icon: SecurityCheckIcon,
        isActive: (p) => p.startsWith("/a/verifications"),
      },
      {
        label: "Users",
        href: "/a/users",
        icon: UserGroupIcon,
        isActive: (p) => p.startsWith("/a/users"),
      },
    ],
    // No profile page, so the Account tab opens the menu instead
    account: { isActive: () => false },
    menuLinks: [],
    // themeToggle: true,
  },
};

function isRole(value: unknown): value is Role {
  return typeof value === "string" && value in ROLE_CONFIG;
}

// ---------------------------------------------------------------------------
// Account menu, shared by the desktop rail and the mobile sheet
// ---------------------------------------------------------------------------

function AccountMenuItems({
  config,
  user,
  name,
  onNavigate,
}: {
  config: RoleConfig;
  user?: SidebarUser;
  name: string;
  onNavigate: () => void;
}) {
  const logout = useLogout();

  return (
    <>
      <div className="px-4 pb-2 pt-3">
        <p className="truncate text-sm font-semibold text-foreground">{name}</p>
        {user?.email && (
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        )}
      </div>

      <div className="my-1 h-px bg-border" />

      {config.menuLinks.map((entry) => (
        <Link
          key={entry.href}
          href={entry.href}
          role="menuitem"
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-medium text-foreground/80 transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <HugeiconsIcon icon={entry.icon} size={18} aria-hidden="true" />
          {entry.label}
        </Link>
      ))}

      <button
        type="button"
        role="menuitem"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-full px-4 text-sm font-medium text-danger-strong transition-colors hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <HugeiconsIcon icon={Logout01Icon} size={18} aria-hidden="true" />
        {logout.isPending ? "Logging out…" : "Log out"}
      </button>
    </>
  );
}

// ---------------------------------------------------------------------------
// Desktop rail panel
// ---------------------------------------------------------------------------

function SidebarPanel({
  collapsed,
  config,
  user,
  loading,
}: {
  collapsed: boolean;
  config?: RoleConfig;
  user?: SidebarUser;
  loading: boolean;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!footerRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const name = getDisplayName(user);
  const label = collapsed ? "sr-only" : "relative truncate";

  return (
    <LayoutGroup id="sidebar-desktop">
      <div className="flex h-full flex-col">
        {/* Header */}
        <div
          className={`flex h-16 shrink-0 items-center ${
            collapsed ? "justify-center" : "justify-between ps-6 pe-3"
          }`}
        >
          <Link
            href={config?.homeHref ?? "/"}
            aria-label="Handigo home"
            className="flex min-h-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-display text-xl font-extrabold tracking-[-.04em] text-foreground">
              {collapsed ? "H" : "Handigo"}
              <span className="text-primary">.</span>
            </span>
          </Link>
        </div>

        {/* Navigation */}
        <nav
          aria-label={config?.ariaLabel ?? "Navigation"}
          onMouseLeave={() => setHovered(null)}
          className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2"
        >
          {!config ? (
            <div className="flex flex-col gap-1" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="block h-11 animate-pulse rounded-full bg-foreground/5"
                />
              ))}
            </div>
          ) : (
            <ul className="flex flex-col gap-1">
              {config.items.map((item) => {
                const active = item.isActive(pathname);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      onMouseEnter={() => setHovered(item.href)}
                      onFocus={() => setHovered(item.href)}
                      onBlur={() => setHovered(null)}
                      className={`relative flex min-h-11 items-center rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        collapsed ? "justify-center" : "gap-3 px-4"
                      } ${
                        active
                          ? "text-white"
                          : "text-foreground/70 hover:text-foreground"
                      }`}
                    >
                      {!collapsed && hovered === item.href && !active && (
                        <motion.span
                          layoutId="sidebar-hover-pill"
                          className="absolute inset-0 rounded-full bg-foreground/5"
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 38,
                          }}
                        />
                      )}
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          className="absolute inset-0 rounded-full bg-brand-ink"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 34,
                          }}
                        />
                      )}
                      <HugeiconsIcon
                        icon={item.icon}
                        size={20}
                        strokeWidth={active ? 2 : 1.6}
                        aria-hidden="true"
                        className={`relative shrink-0 ${
                          active ? "text-brand-lime" : ""
                        }`}
                      />
                      <span className={label}>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        {/* Profile */}
        <div
          ref={footerRef}
          className="relative shrink-0 border-t border-border p-3"
        >
          <AnimatePresence>
            {menuOpen && config && (
              <motion.div
                role="menu"
                aria-label="Account menu"
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.2, ease: EASE }}
                style={{
                  transformOrigin: collapsed ? "bottom left" : "bottom center",
                }}
                className={`absolute rounded-3xl border border-border bg-background p-2 shadow-lg ${
                  collapsed
                    ? "bottom-3 inset-s-full ms-2 w-60"
                    : "inset-x-3 bottom-full mb-2"
                }`}
              >
                <AccountMenuItems
                  config={config}
                  user={user}
                  name={name}
                  onNavigate={() => setMenuOpen(false)}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {loading || !config ? (
            <div
              className={`flex min-h-14 animate-pulse items-center gap-3 ${
                collapsed ? "justify-center" : "px-2"
              }`}
              aria-hidden
            >
              <span className="size-10 rounded-full bg-foreground/10" />
              {!collapsed && (
                <span className="h-4 w-24 rounded-full bg-foreground/10" />
              )}
            </div>
          ) : (
            <motion.button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={collapsed ? `${name}, account menu` : undefined}
              title={collapsed ? name : undefined}
              onClick={() => setMenuOpen((open) => !open)}
              whileTap={{ scale: 0.98 }}
              className={`flex min-h-14 w-full cursor-pointer items-center rounded-full text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                collapsed ? "justify-center p-1" : "gap-3 p-2 pe-4"
              } ${menuOpen ? "bg-foreground/5" : "hover:bg-foreground/5"}`}
            >
              <UserAvatar user={user} />
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {config.roleLabel}
                    </span>
                  </span>
                  <HugeiconsIcon
                    icon={UnfoldMoreIcon}
                    size={16}
                    className="shrink-0 text-foreground/50"
                    aria-hidden="true"
                  />
                </>
              )}
            </motion.button>
          )}
        </div>
      </div>
    </LayoutGroup>
  );
}

// ---------------------------------------------------------------------------
// Mobile tab bar with a liquid bulge
// ---------------------------------------------------------------------------

// Bar outline with a notch that follows the circle's curve. The notch widens
// a little with the circle's speed, which reads as the bar stretching. With
// no active tab there is no circle, so the outline is a plain rounded bar.
function buildPath(w: number, cx: number, velocity: number, notch: boolean) {
  const r = BAR_R;

  if (!notch) {
    return [
      `M ${r} 0`,
      `H ${w - r}`,
      `A ${r} ${r} 0 0 1 ${w} ${r}`,
      `V ${BAR_H - r}`,
      `A ${r} ${r} 0 0 1 ${w - r} ${BAR_H}`,
      `H ${r}`,
      `A ${r} ${r} 0 0 1 0 ${BAR_H - r}`,
      `V ${r}`,
      `A ${r} ${r} 0 0 1 ${r} 0`,
      "Z",
    ].join(" ");
  }

  const stretch = Math.min(Math.abs(velocity) / 1600, 1);
  const ry = NOTCH_R - stretch * 3;
  const rx = NOTCH_R + stretch * 8;

  // Where an ellipse centered at (cx, CIRCLE_CENTER_Y) crosses the bar's top
  const h = rx * Math.sqrt(1 - (CIRCLE_CENTER_Y / ry) ** 2);

  const c = Math.min(Math.max(cx, r + h + 2), w - r - h - 2);
  const x1 = c - h;
  const x2 = c + h;

  return [
    `M ${r} 0`,
    `H ${x1}`,
    `A ${rx} ${ry} 0 0 0 ${x2} 0`,
    `H ${w - r}`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `V ${BAR_H - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${BAR_H}`,
    `H ${r}`,
    `A ${r} ${r} 0 0 1 0 ${BAR_H - r}`,
    `V ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    "Z",
  ].join(" ");
}

function TabFace({
  visual,
  label,
  active,
}: {
  visual: React.ReactNode;
  label: string;
  active: boolean;
}) {
  return (
    <motion.span
      whileTap={{ scale: 0.9 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className="flex h-full flex-col items-center justify-end gap-1 pb-2.5"
    >
      <motion.span
        initial={false}
        animate={{
          opacity: active ? 0 : 1,
          y: active ? 10 : 0,
          scale: active ? 0.7 : 1,
        }}
        transition={{ duration: 0.25, ease: EASE }}
        className="flex text-foreground/60"
      >
        {visual}
      </motion.span>
      <span
        className={`text-[10px] font-semibold leading-none transition-colors duration-300 ${
          active ? "text-foreground" : "text-foreground/55"
        }`}
      >
        {label}
      </span>
    </motion.span>
  );
}

type MobileItem = {
  label: string;
  href?: string;
  icon: IconSvgElement;
  isActive: (pathname: string) => boolean;
  isAccount: boolean;
};

function MobileTabBar({
  config,
  user,
  loading,
}: {
  config: RoleConfig;
  user?: SidebarUser;
  loading: boolean;
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [barWidth, setBarWidth] = useState(0);
  const [pathD, setPathD] = useState("");
  // The account menu closes by itself whenever the route changes
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const placed = useRef(false);

  const width = useMotionValue(0);
  const x = useMotionValue(0);
  const velocity = useVelocity(x);

  const items: MobileItem[] = [
    ...config.items.map((item) => ({
      label: item.shortLabel ?? item.label,
      href: item.href,
      icon: item.icon,
      isActive: item.isActive,
      isAccount: false,
    })),
    {
      label: "Account",
      href: config.account.href,
      icon: UserIcon,
      isActive: config.account.isActive,
      isAccount: true,
    },
  ];

  const count = items.length;
  const accountIndex = count - 1;
  const routeIndex = items.findIndex((item) => item.isActive(pathname));
  const hasActive = routeIndex !== -1;
  // On pages that are not a tab (for example Help) the circle is hidden,
  // so the index only decides where it rests.
  const activeIndex = hasActive ? routeIndex : 0;
  const activeIcon = items[activeIndex].icon;

  // The outline lives in React state instead of an animated SVG attribute,
  // so the bar background always paints.
  const redraw = useCallback(() => {
    const w = width.get();
    setPathD(w > 0 ? buildPath(w, x.get(), velocity.get(), hasActive) : "");
  }, [width, x, velocity, hasActive]);

  useMotionValueEvent(x, "change", redraw);
  useMotionValueEvent(velocity, "change", redraw);
  useMotionValueEvent(width, "change", redraw);

  const circleX = useTransform(x, (value) => value - CIRCLE / 2);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const update = () => {
      const w = el.getBoundingClientRect().width;
      width.set(w);
      setBarWidth(w);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);

  useEffect(() => {
    if (!barWidth) return;

    const slot = (barWidth - PAD * 2) / count;
    const target = PAD + slot * (activeIndex + 0.5);

    if (!placed.current || reduce) {
      x.set(target);
      placed.current = true;
      return;
    }

    const controls = animate(x, target, {
      type: "spring",
      stiffness: 300,
      damping: 30,
      mass: 0.9,
    });
    return () => controls.stop();
  }, [activeIndex, barWidth, count, reduce, x]);

  // Close the account menu on outside tap or Escape
  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setMenuPath(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const ready = barWidth > 0;
  const name = getDisplayName(user);
  const slotClass =
    "relative block h-full w-full cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  // Extends the active slot upward so tapping the circle works too
  const reach =
    "before:absolute before:inset-x-0 before:-top-7 before:h-7 before:content-['']";

  const accountVisual = loading ? (
    <span className="size-6 animate-pulse rounded-full bg-foreground/10" />
  ) : (
    <UserAvatar user={user} size="xs" />
  );

  return (
    <nav
      ref={navRef}
      aria-label={config.ariaLabel}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div
        ref={barRef}
        className="pointer-events-auto relative mx-auto max-w-md"
        style={{ height: BAR_H }}
      >
        {/* Account menu for roles without a profile page */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              role="menu"
              aria-label="Account menu"
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.2, ease: EASE }}
              style={{ transformOrigin: "bottom right" }}
              className="absolute inset-x-0 bottom-[calc(100%+1.75rem)] rounded-3xl border border-border bg-background p-2 shadow-lg"
            >
              <AccountMenuItems
                config={config}
                user={user}
                name={name}
                onNavigate={() => setMenuPath(null)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bar with the notch. Colors come straight from the theme. */}
        <svg
          aria-hidden
          width="100%"
          height={BAR_H}
          className="absolute inset-0 overflow-visible drop-shadow-[0_8px_20px_rgba(21,40,33,.12)]"
        >
          <path
            d={pathD}
            style={{
              fill: "var(--background)",
              stroke: "var(--border)",
              strokeWidth: 1,
              strokeLinejoin: "round",
            }}
          />
        </svg>

        {/* Floating circle. The ring fills the gap between it and the notch. */}
        <motion.div
          aria-hidden
          initial={false}
          animate={{ opacity: ready && hasActive ? 1 : 0 }}
          transition={{ duration: 0.2 }}
          style={{
            x: circleX,
            top: CIRCLE_TOP,
            width: CIRCLE,
            height: CIRCLE,
            boxShadow: `0 0 0 ${RING}px var(--background)`,
          }}
          className="pointer-events-none absolute left-0 flex items-center justify-center rounded-full bg-brand-ink text-brand-lime"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={activeIndex}
              initial={{ scale: 0.3, rotate: -60, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.3, rotate: 60, opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              className="flex"
            >
              {activeIndex === accountIndex ? (
                loading ? (
                  <span className="size-9 animate-pulse rounded-full bg-white/15" />
                ) : (
                  <UserAvatar user={user} size="sm" />
                )
              ) : (
                <HugeiconsIcon icon={activeIcon} size={20} strokeWidth={1.8} />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        {/* Tabs */}
        <ul
          className="relative grid h-full"
          style={{
            gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
            paddingInline: PAD,
          }}
        >
          {items.map((item, index) => {
            const active = hasActive && activeIndex === index;
            const face = (
              <TabFace
                visual={
                  item.isAccount ? (
                    accountVisual
                  ) : (
                    <HugeiconsIcon
                      icon={item.icon}
                      size={20}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  )
                }
                label={item.label}
                active={active}
              />
            );

            return (
              <li key={item.href ?? "account"} className="h-full">
                {item.href ? (
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`${slotClass} ${active ? reach : ""}`}
                  >
                    {face}
                  </Link>
                ) : (
                  <button
                    type="button"
                    aria-label="Account menu"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuPath(menuOpen ? null : pathname)}
                    className={slotClass}
                  >
                    {face}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Shell: collapsible rail on lg, floating tab bar below
// ---------------------------------------------------------------------------

export function AppNavigation() {
  const { collapsed, toggle } = useSidebar();

  const { data: me, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: GetMeQuery,
  });

  const role = me?.success ? (me.data as { role?: unknown }).role : undefined;
  const config = isRole(role) ? ROLE_CONFIG[role] : undefined;

  // Signed out, or a role without navigation
  if (!isLoading && !config) return null;

  const user = me?.success ? (me.data as unknown as SidebarUser) : undefined;

  return (
    <MotionConfig reducedMotion="user">
      {/* Desktop rail */}
      <aside
        className={`fixed inset-y-0 inset-s-0 z-40 hidden border-e border-border bg-brand-paper lg:block ${WIDTH_TRANSITION} ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <SidebarPanel
          collapsed={collapsed}
          config={config}
          user={user}
          loading={isLoading}
        />

        <motion.button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="absolute -inset-e-3 top-5 z-10 flex size-6 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-foreground/70 shadow-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <motion.span
            initial={false}
            animate={{ rotate: collapsed ? 180 : 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="flex"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} aria-hidden="true" />
          </motion.span>
        </motion.button>
      </aside>

      {/* Mobile tab bar, rendered once the role is known */}
      {config && <MobileTabBar config={config} user={user} loading={isLoading} />}
    </MotionConfig>
  );
}

// Keeps existing imports of the old customer component working
export { AppNavigation as SidebarNavigation };