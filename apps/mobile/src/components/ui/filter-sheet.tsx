import { useEffect, useRef, useState } from "react";
import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCategoryName } from "@/lib/category-names";
import { useTranslation } from "@/store/language";
import { useCategories } from "@/store/categories";
import type { Filters } from "@/store/professionals";

const SPRING = { damping: 22, stiffness: 220, mass: 0.9 };
const EXPERIENCE = [undefined, 1, 3, 5, 10];

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`rounded-full border px-4 py-3 ${selected ? "border-foreground bg-primary-soft" : "border-border bg-surface"}`}
    >
      <Text className="font-body-semibold text-sm text-foreground">{label}</Text>
    </Pressable>
  );
}

type Props = {
  visible: boolean;
  value: Filters;
  onClose: () => void;
  onApply: (f: Filters) => void;
};

export function FilterSheet({ visible, value, onClose, onApply }: Props) {
  const text = useTranslation().t.home;
  const categoryName = useCategoryName();
  const categories = useCategories((s) => s.items);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const offset = useSharedValue(height);
  const [draft, setDraft] = useState<Filters>(value);

  useEffect(() => {
    if (!visible) return;
    setDraft(value);
    offset.value = height;
    offset.value = withSpring(0, SPRING);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = (after?: () => void) => {
    const done = () => {
      onClose();
      after?.();
    };
    offset.value = withTiming(height, { duration: 220 }, (finished) => {
      if (finished) runOnJS(done)();
    });
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => {
        offset.value = Math.max(0, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.8) closeRef.current();
        else offset.value = withSpring(0, SPRING);
      },
      onPanResponderTerminate: () => {
        offset.value = withSpring(0, SPRING);
      },
    }),
  ).current;

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

  const section = (title: string, chips: React.ReactNode) => (
    <View className="mb-5">
      <Text className="mb-3 font-body-semibold text-sm text-muted">{title}</Text>
      <View className="flex-row flex-wrap gap-2">{chips}</View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => close()}>
      <View className="flex-1 justify-end">
        <Pressable
          accessibilityLabel={text.back}
          onPress={() => close()}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: "rgba(0,0,0,0.35)",
          }}
        />
        <Animated.View
          style={[
            sheetStyle,
            {
              backgroundColor: "#faf7f4",
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              maxHeight: height * 0.85,
            },
          ]}
        >
          <View {...pan.panHandlers} className="items-center px-6 pb-4 pt-3">
            <View className="h-1 w-10 rounded-full bg-border" />
            <Text className="mt-4 self-start font-display text-xl text-foreground">
              {text.filters}
            </Text>
          </View>
          <ScrollView className="px-6" style={{ flexGrow: 0 }}>
            {section(
              text.service,
              [{ id: undefined, name: text.any }, ...(categories ?? [])].map((c) => (
                <Chip
                  key={c.id ?? "any"}
                  label={c.id ? categoryName(c.name) : c.name}
                  selected={draft.serviceCategoryId === c.id}
                  onPress={() => setDraft({ ...draft, serviceCategoryId: c.id })}
                />
              )),
            )}
            {section(
              text.experience,
              EXPERIENCE.map((years) => (
                <Chip
                  key={years ?? "any"}
                  label={years ? `${years}+ ${text.years}` : text.any}
                  selected={draft.minExperience === years}
                  onPress={() => setDraft({ ...draft, minExperience: years })}
                />
              )),
            )}
            {section(
              text.available,
              <Chip
                label={text.available}
                selected={!!draft.available}
                onPress={() =>
                  setDraft({ ...draft, available: draft.available ? undefined : true })
                }
              />,
            )}
          </ScrollView>
          <View
            className="flex-row items-center gap-4 px-6 pt-3"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <Pressable onPress={() => setDraft({})} hitSlop={12} accessibilityRole="button">
              <Text className="font-body-semibold text-sm text-muted">{text.clear}</Text>
            </Pressable>
            <Pressable
              onPress={() => close(() => onApply(draft))}
              accessibilityRole="button"
              className="flex-1 items-center rounded-full py-4"
              style={{ backgroundColor: "#ff6b00" }}
            >
              <Text className="font-body-semibold text-base text-foreground">{text.apply}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
