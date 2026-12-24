import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

export function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3 px-6 py-4">
      {router.canGoBack() && (
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color="#14110f" />
        </Pressable>
      )}
      <Text className="flex-1 font-display text-2xl text-foreground">{title}</Text>
      {right}
    </View>
  );
}
