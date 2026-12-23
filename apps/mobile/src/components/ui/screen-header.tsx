// src/components/screen-header.tsx
import { Ionicons } from "@expo/vector-icons";
import { router, useCanGoBack } from "expo-router";
import { Pressable, Text, View } from "react-native";

export function ScreenHeader({ title }: { title: string }) {
  const canGoBack = useCanGoBack();

  return (
    <View className="flex-row items-center gap-3 px-6 py-4">
      {canGoBack && (
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color="#14110f" />
        </Pressable>
      )}
      <Text className="font-display text-2xl text-foreground">{title}</Text>
    </View>
  );
}
