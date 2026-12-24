import type { Source } from "@/lib/attachments";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

const ITEMS: { source: Source; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { source: "photos", icon: "images", color: "#2563eb" },
  { source: "camera", icon: "camera", color: "#14110f" },
  { source: "document", icon: "document-text", color: "#0f766e" },
];

type Props = { labels: Record<Source, string>; onPick: (source: Source) => void };

export function AttachmentSheet({ labels, onPick }: Props) {
  return (
    <View className="rounded-t-3xl border-t border-border bg-surface px-4 pb-4 pt-2">
      <View className="mb-4 h-1 w-12 self-center rounded-full bg-border" />
      <View className="flex-row justify-around">
        {ITEMS.map(({ source, icon, color }) => (
          <Pressable
            key={source}
            onPress={() => onPick(source)}
            accessibilityRole="button"
            className="items-center gap-2 active:opacity-70"
          >
            <View className="h-14 w-20 items-center justify-center rounded-full bg-background">
              <Ionicons name={icon} size={28} color={color} />
            </View>
            <Text className="font-body text-xs text-foreground">{labels[source]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
