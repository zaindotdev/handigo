// src/components/state-card.tsx
import { Pressable, Text, View } from "react-native";

type Props = { message: string; action?: string; onPress?: () => void };

export function StateCard({ message, action, onPress }: Props) {
  return (
    <View className="items-center rounded-2xl border border-border bg-surface p-5">
      <Text className="text-center font-body text-sm text-muted">{message}</Text>
      {action && (
        <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button">
          <Text className="mt-3 font-body-semibold text-sm text-foreground underline">{action}</Text>
        </Pressable>
      )}
    </View>
  );
}
