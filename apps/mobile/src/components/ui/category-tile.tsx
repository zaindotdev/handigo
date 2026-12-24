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
  [/garden|lawn|landscap/i, "leaf-outline"],
  [/lock/i, "key-outline"],
  [/pest/i, "bug-outline"],
];

const iconFor = (name: string): IconName =>
  ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? "construct-outline";

const SHADOW = { boxShadow: "0px 4px 12px rgba(20, 17, 15, 0.08)" };

type Props = {
  category: Category;
  width: number;
  onPress: () => void;
  card?: boolean;
};

export function CategoryTile({ category, width, onPress, card = false }: Props) {
  const icon = <Ionicons name={iconFor(category.name)} size={28} color="#ff6b00" />;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ width }}
      className="items-center active:opacity-70"
    >
      {card ? (
        <View
          style={[SHADOW, { width, height: 104 }]}
          className="items-center justify-center rounded-2xl bg-surface px-2"
        >
          {icon}
          <Text numberOfLines={2} className="mt-2 text-center font-body text-xs text-foreground">
            {category.name}
          </Text>
        </View>
      ) : (
        <>
          <View
            style={SHADOW}
            className="h-16 w-16 items-center justify-center rounded-2xl bg-surface"
          >
            {icon}
          </View>
          <Text numberOfLines={2} className="mt-2 text-center font-body text-xs text-foreground">
            {category.name}
          </Text>
        </>
      )}
    </Pressable>
  );
}
