import { Href, router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type Action = { label: string; href?: Href; onPress?: () => void };
type Props = { title: string; body: string; actions?: Action[] };

export function Screen({ title, body, actions = [] }: Props) {
  return (
    <View className="flex-1 bg-ink px-6 pb-10 pt-20">
      <Text className="font-display text-3xl text-white">{title}</Text>
      <View className="mt-6 rounded-3xl bg-teal-950 p-6">
        <Text className="font-sans text-base leading-6 text-teal-100/80">{body}</Text>
      </View>
      <View className="mt-auto gap-3">
        {actions.map(({ label, href, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            className="items-center rounded-2xl bg-amber-500 py-4 active:bg-amber-600"
            onPress={() => {
              onPress?.();
              if (href) router.push(href);
            }}
          >
            <Text className="font-semibold text-base text-ink">{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
