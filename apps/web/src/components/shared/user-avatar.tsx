export type AvatarUser = {
  id?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  avatarUrl?: string | null;
  image?: string | null;
};

export function getDisplayName(user?: AvatarUser) {
  if (!user) return "";
  const full = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return full || user.name || user.email || "Your account";
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "H"
  );
}

// Photo if there is one, otherwise initials on a gradient picked from the
// user's id, so every user keeps their own color.
const PALETTES = [
  { bg: "linear-gradient(135deg, var(--brand-lime), var(--brand-mint))", fg: "var(--brand-ink)" },
  { bg: "linear-gradient(135deg, var(--brand-sand), var(--brand-star))", fg: "var(--brand-ink)" },
  {
    bg: "linear-gradient(135deg, var(--brand-mint-soft), var(--brand-mint))",
    fg: "var(--brand-ink)",
  },
  { bg: "linear-gradient(135deg, var(--primary), var(--brand-mint))", fg: "#ffffff" },
  { bg: "linear-gradient(135deg, var(--chart-3), var(--brand-mint-soft))", fg: "#ffffff" },
  { bg: "linear-gradient(135deg, var(--chart-5), var(--brand-sand))", fg: "#ffffff" },
  { bg: "linear-gradient(135deg, var(--chart-4), var(--brand-lime))", fg: "var(--brand-ink)" },
  { bg: "linear-gradient(135deg, var(--brand-ink-soft), var(--brand-mint))", fg: "#ffffff" },
] as const;

function hashString(value: string) {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const SIZES = {
  xs: "size-6 text-[10px]",
  sm: "size-9 text-xs",
  md: "size-10 text-sm",
  xl: "size-24 text-3xl sm:size-28",
} as const;

export function UserAvatar({
  user,
  size = "md",
}: {
  user?: AvatarUser;
  size?: keyof typeof SIZES;
}) {
  const name = getDisplayName(user);
  const src = user?.avatarUrl ?? user?.image;
  const seed = user?.id ?? user?.email ?? name;
  const palette = PALETTES[hashString(seed) % PALETTES.length];

  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-extrabold ${SIZES[size]}`}
      style={src ? undefined : { backgroundImage: palette.bg, color: palette.fg }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`${name} profile photo`} className="size-full object-cover" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
