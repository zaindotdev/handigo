import { useEffect, useState } from "react";
import { Animated, View } from "react-native";

export function TypingBubble({ label }: { label: string }) {
  const [dots] = useState(() => [0, 1, 2].map(() => new Animated.Value(0.3)));

  useEffect(() => {
    const step = (value: Animated.Value, toValue: number) =>
      Animated.timing(value, { toValue, duration: 300, useNativeDriver: true });
    const animation = Animated.loop(
      Animated.stagger(
        150,
        dots.map((dot) => Animated.sequence([step(dot, 1), step(dot, 0.3)])),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [dots]);

  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      className="mx-4 mb-2 flex-row gap-1.5 rounded-2xl rounded-bl-md border border-border bg-surface px-4 py-4"
      style={{ alignSelf: "flex-start" }}
    >
      {dots.map((opacity, i) => (
        <Animated.View
          key={i}
          style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#6b625c", opacity }}
        />
      ))}
    </View>
  );
}
