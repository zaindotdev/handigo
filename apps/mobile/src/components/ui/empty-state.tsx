// src/components/ui/empty-state.tsx
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

type Action = { label: string; onPress: () => void };

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: Action;
  secondary?: Action;
};

export function EmptyState({ icon, title, body, action, secondary }: Props) {
  return (
    <View className="items-center rounded-3xl border border-border bg-surface px-6 py-8">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
        <Ionicons name={icon} size={30} color="#ff6b00" />
      </View>
      <Text className="mt-4 text-center font-display text-lg text-foreground">{title}</Text>
      <Text className="mt-2 text-center font-body text-sm leading-5 text-muted">{body}</Text>

      {action && (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          className="mt-5 items-center self-stretch rounded-full bg-foreground py-4 active:opacity-80"
        >
          <Text className="font-body-semibold text-sm text-background">{action.label}</Text>
        </Pressable>
      )}
      {secondary && (
        <Pressable onPress={secondary.onPress} hitSlop={12} accessibilityRole="button">
          <Text className="mt-4 font-body-semibold text-sm text-foreground underline">
            {secondary.label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
