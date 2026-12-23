import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View, type DimensionValue } from "react-native";
import { useTranslation } from "@/store/language";
import { iconFor } from "@/lib/service-icons";
import type { Category } from "@/store/service-categories";

export function ServiceTile({ category, width }: { category: Category; width: DimensionValue }) {
  const { t } = useTranslation();
  const categoryName = (name: string) => t.categories[name as keyof typeof t.categories] ?? name;
  return (
    <Pressable
      onPress={() => {
        // TODO: open the "post a job" screen with category.id selected
      }}
      accessibilityRole="button"
      style={{ width }}
      className="items-center active:opacity-70"
    >
      <View className="h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface">
        <Ionicons name={iconFor(category.name)} size={28} color="#ff6b00" />
      </View>
      <Text numberOfLines={2} className="mt-2 text-center font-body text-xs text-foreground">
        {categoryName(category.name)}
      </Text>
    </Pressable>
  );
}
