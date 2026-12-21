// components/navigations/c/sidebar-navigation.tsx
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
import {
  Briefcase,
  ChevronLeft,
  ChevronsUpDown,
  Home,
  LifeBuoy,
  LogOut,
  MessagesSquare,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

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
// The notch is a curve that hugs the circle plus its ring. The circle's
// center sits at y = CIRCLE_TOP + CIRCLE / 2, so the notch bottoms out at
// center + radius, which is exactly where the ring ends.
const NOTCH_R = CIRCLE / 2 + RING; // 29
const CIRCLE_CENTER_Y = CIRCLE_TOP + CIRCLE / 2; // -4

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
// Data
// ---------------------------------------------------------------------------

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    label: "Home",
    href: "/c/feed",
    icon: Home,
    isActive: (p) => p === "/c/feed",
  },
  {
    label: "Jobs",
    href: "/c/requests",
    icon: Briefcase,
    isActive: (p) => p.startsWith("/c/requests"),
  },
  {
    label: "Pros",
    href: "/c/professionals",
    icon: Users,
    isActive: (p) => p.startsWith("/c/professionals"),
  },
  {
    label: "Chats",
    href: "/c/chats",
    icon: MessagesSquare,
    isActive: (p) => p.startsWith("/c/chats"),
  },
];

// The mobile bar adds Account as a regular link to the profile page.
// Its icon is only a fallback, the bar shows the user's avatar instead.
const MOBILE_ITEMS: NavItem[] = [
  ...NAV_ITEMS,
  {
    label: "Account",
    href: "/c/profile",
    icon: User,
    isActive: (p) => p.startsWith("/c/profile"),
  },
];

const ACCOUNT_LINKS = [
  { label: "Profile", href: "/c/profile", icon: User },
  { label: "Help center", href: "/help", icon: LifeBuoy },
];

// ---------------------------------------------------------------------------
// Desktop rail panel
// ---------------------------------------------------------------------------

function SidebarPanel({
  collapsed,
  user,
  loading,
}: {
  collapsed: boolean;
  user?: SidebarUser;
  loading: boolean;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const logout = useLogout();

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
            href="/c/feed"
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
          aria-label="Customer navigation"
          onMouseLeave={() => setHovered(null)}
          className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              const Icon = item.icon;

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
                    <Icon
                      aria-hidden="true"
                      className={`relative size-5 shrink-0 ${
                        active ? "text-brand-lime" : ""
                      }`}
                    />
                    <span className={label}>
                      {item.href === "/c/requests"
                        ? "Your jobs"
                        : item.href === "/c/professionals"
                          ? "Professionals"
                          : item.href === "/c/chats"
                            ? "Messages"
                            : item.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Profile */}
        <div
          ref={footerRef}
          className="relative shrink-0 border-t border-border p-3"
        >
          <AnimatePresence>
            {menuOpen && (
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
                <div className="px-4 pb-2 pt-3">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {name}
                  </p>
                  {user?.email && (
                    <p className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  )}
                </div>

                <div className="my-1 h-px bg-border" />

                {ACCOUNT_LINKS.map((entry) => (
                  <Link
                    key={entry.href}
                    href={entry.href}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-medium text-foreground/80 transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <entry.icon className="size-4" aria-hidden="true" />
                    {entry.label}
                  </Link>
                ))}

                <div className="my-1 h-px bg-border" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => logout.mutate()}
                  disabled={logout.isPending}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-full px-4 text-sm font-medium text-danger-strong transition-colors hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  {logout.isPending ? "Logging out…" : "Log out"}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? (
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
                      Customer
                    </span>
                  </span>
                  <ChevronsUpDown
                    className="size-4 shrink-0 text-foreground/50"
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

function MobileTabBar({
  user,
  loading,
}: {
  user?: SidebarUser;
  loading: boolean;
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [barWidth, setBarWidth] = useState(0);
  const [pathD, setPathD] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const placed = useRef(false);

  const width = useMotionValue(0);
  const x = useMotionValue(0);
  const velocity = useVelocity(x);

  const count = MOBILE_ITEMS.length;
  const accountIndex = count - 1;
  const routeIndex = MOBILE_ITEMS.findIndex((item) => item.isActive(pathname));
  const hasActive = routeIndex !== -1;
  // On pages that are not a tab (for example Help) the circle is hidden,
  // so the index only decides where it rests.
  const activeIndex = hasActive ? routeIndex : 0;
  const ActiveIcon = MOBILE_ITEMS[activeIndex].icon;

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

  const ready = barWidth > 0;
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
      aria-label="Customer navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div
        ref={barRef}
        className="pointer-events-auto relative mx-auto max-w-md"
        style={{ height: BAR_H }}
      >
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
                <ActiveIcon className="size-5" />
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
          {MOBILE_ITEMS.map((item, index) => {
            const active = hasActive && activeIndex === index;
            const Icon = item.icon;

            return (
              <li key={item.href} className="h-full">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`${slotClass} ${active ? reach : ""}`}
                >
                  <TabFace
                    visual={
                      index === accountIndex ? (
                        accountVisual
                      ) : (
                        <Icon className="size-5" aria-hidden="true" />
                      )
                    }
                    label={item.label}
                    active={active}
                  />
                </Link>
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

export function SidebarNavigation() {
  const { collapsed, toggle } = useSidebar();

  const { data: me, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: GetMeQuery,
  });

  if (
    !isLoading &&
    (!me || me.success === false || me.data?.role !== "CUSTOMER")
  ) {
    return null;
  }

  const user = me?.success ? (me.data as unknown as SidebarUser) : undefined;

  return (
    <MotionConfig reducedMotion="user">
      {/* Desktop rail */}
      <aside
        className={`fixed inset-y-0 inset-s-0 z-40 hidden border-e border-border bg-brand-paper lg:block ${WIDTH_TRANSITION} ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <SidebarPanel collapsed={collapsed} user={user} loading={isLoading} />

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
            <ChevronLeft className="size-4" aria-hidden="true" />
          </motion.span>
        </motion.button>
      </aside>

      {/* Mobile tab bar */}
      <MobileTabBar user={user} loading={isLoading} />
    </MotionConfig>
  );
}