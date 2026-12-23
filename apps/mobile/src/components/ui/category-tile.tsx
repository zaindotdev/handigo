// src/components/category-tile.tsx
import type { Category } from "@/store/service-categories";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: [RegExp, IconName][] = [
  [/appliance/i, "tv-outline"],
  [/plumb|water/i, "water-outline"],
  [/electric|wiring/i, "flash-outline"],
  [/\bac\b|\bair\b|cooling|hvac/i, "snow-outline"],
  [/paint/i, "color-palette-outline"],
  [/clean/i, "sparkles-outline"],
  [/carpent|wood/i, "hammer-outline"],
  [/garden|lawn/i, "leaf-outline"],
];

const iconFor = (name: string): IconName =>
  ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? "construct-outline";

type Props = { category: Category; width: number | `${number}%`; onPress: () => void };

export function CategoryTile({ category, width, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ width }}
      className="items-center active:opacity-70"
    >
      <View className="h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface">
        <Ionicons name={iconFor(category.name)} size={28} color="#ff6b00" />
      </View>
      <Text numberOfLines={2} className="mt-2 text-center font-body text-xs text-foreground">
        {category.name}
      </Text>
    </Pressable>
  );
}
