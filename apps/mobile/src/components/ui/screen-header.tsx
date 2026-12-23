import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "@/store/language";

export function ScreenHeader({ title }: { title: string }) {
  const text = useTranslation().t.home;
  return (
    <View className="flex-row items-center gap-3 px-6 py-4">
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={text.back}
      >
        <Ionicons name="arrow-back" size={24} color="#1a1a1a" />
      </Pressable>
      <Text className="font-display text-xl text-foreground">{title}</Text>
    </View>
  );
}
