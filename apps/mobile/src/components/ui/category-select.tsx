// src/components/ui/category-select.tsx
import { useTranslation } from "@/store/language";
import { useServiceCategories } from "@/store/service-categories";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ElementRef } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";

type Props = { value?: string; onChange: (categoryId?: string) => void };

type Anchor = { x: number; y: number; width: number; height: number };

const MENU_HEIGHT = 260;
const GAP = 8;

export function CategorySelect({ value, onChange }: Props) {
  const text = useTranslation().t.customer;
  const categories = useServiceCategories((s) => s.categories);
  const { height: screenHeight } = useWindowDimensions();
  const field = useRef<ElementRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const options = [{ id: undefined, name: text.any }, ...(categories ?? [])];
  const selected = options.find((o) => o.id === value)?.name ?? text.any;
  const close = () => setAnchor(null);

  const open = () => {
    field.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  };

  // Opens below the field, or above it when there isn't room.
  const fitsBelow = anchor && anchor.y + anchor.height + GAP + MENU_HEIGHT < screenHeight;
  const position = anchor
    ? fitsBelow
      ? { top: anchor.y + anchor.height + GAP }
      : { bottom: screenHeight - anchor.y + GAP }
    : null;

  return (
    <View ref={field} collapsable={false}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${text.category}: ${selected}`}
        accessibilityState={{ expanded: !!anchor }}
        className="flex-row items-center justify-between rounded-2xl border border-border bg-surface px-4 py-4"
      >
        <Text className="font-body text-base text-foreground">{selected}</Text>
        <Ionicons name={anchor ? "chevron-up" : "chevron-down"} size={20} color="#6b625c" />
      </Pressable>

      {/* A separate layer, so opening the menu never changes the sheet's height */}
      <Modal
        visible={!!anchor}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={close}
      >
        <Pressable onPress={close} accessibilityLabel="Close menu" style={{ flex: 1 }} />

        {anchor && (
          <View
            style={{
              position: "absolute",
              left: anchor.x,
              width: anchor.width,
              maxHeight: MENU_HEIGHT,
              shadowColor: "#14110f",
              shadowOpacity: 0.15,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
              ...position,
            }}
            className="rounded-2xl border border-border bg-surface"
          >
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingVertical: 4 }}>
              {options.map((option) => {
                const active = option.id === value;
                return (
                  <Pressable
                    key={option.id ?? "any"}
                    onPress={() => {
                      onChange(option.id);
                      close();
                    }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: active }}
                    className={`flex-row items-center justify-between px-4 py-3 ${active ? "bg-primary-soft" : ""}`}
                  >
                    <Text className="font-body text-base text-foreground">{option.name}</Text>
                    {active && <Ionicons name="checkmark" size={20} color="#ff6b00" />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}
