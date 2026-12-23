import type { Ionicons } from "@expo/vector-icons";

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: [RegExp, IconName][] = [
  [/appliance/i, "tv-outline"], // before "air", which also matches "Repair"
  [/plumb|water/i, "water-outline"],
  [/electric|wiring/i, "flash-outline"],
  [/\bac\b|\bair\b|cool|hvac/i, "snow-outline"],
  [/paint/i, "color-palette-outline"],
  [/clean/i, "sparkles-outline"],
  [/carpent|wood/i, "hammer-outline"],
  [/garden|lawn/i, "leaf-outline"],
];

export const iconFor = (name: string): IconName =>
  ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? "construct-outline";
