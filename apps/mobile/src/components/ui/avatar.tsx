// src/components/avatar.tsx
import { Image, Text, View } from "react-native";

type Props = { uri?: string | null; name: string; size?: number };

export function Avatar({ uri, name, size = 44 }: Props) {
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (uri) return <Image source={{ uri }} style={circle} />;

  return (
    <View style={circle} className="items-center justify-center bg-primary-soft">
      <Text className="font-display text-base text-foreground">
        {name.trim().charAt(0).toUpperCase() || "?"}
      </Text>
    </View>
  );
}
