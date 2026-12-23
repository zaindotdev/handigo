// src/components/avatar.tsx
import { Image, Text, View } from "react-native";

type Props = {
  uri?: string | null;
  name: string;
  lastName?: string;
  size?: number;
};

const AVATAR_COLORS = [
  "#243B53",
  "#4B3F72",
  "#31572C",
  "#7A3E48",
  "#145DA0",
  "#6B4F3A",
  "#354F52",
  "#783F8E",
];

function initials(name: string, lastName?: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  const second = lastName?.trim().split(/\s+/)[0] ?? words[1] ?? "";
  const value = `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  return value || "?";
}

function colorFor(name: string) {
  let hash = 0;
  for (const character of name.trim().toLowerCase()) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function Avatar({ uri, name, lastName, size = 44 }: Props) {
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (uri) return <Image source={{ uri }} style={circle} />;

  const fontSize = size < 36 ? 11 : size >= 60 ? 20 : 14;

  return (
    <View style={[circle, { backgroundColor: colorFor(`${name} ${lastName ?? ""}`) }]}>
      <View className="flex-1 items-center justify-center">
        <Text style={{ fontSize }} className="font-display text-white">
          {initials(name, lastName)}
        </Text>
      </View>
    </View>
  );
}
