// src/components/ui/filter-sheet.tsx
import { CategorySelect } from "@/components/ui/category-select";
import { useTranslation } from "@/store/language";
import { NO_FILTERS, type Filters } from "@/store/professionals";
import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  visible: boolean;
  filters: Filters;
  onApply: (filters: Filters) => void;
  onClose: () => void;
};

const SPRING = { damping: 22, stiffness: 220, mass: 0.9, useNativeDriver: true };

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`rounded-full border px-4 py-2 ${active ? "border-primary bg-primary-soft" : "border-border bg-surface"}`}
    >
      <Text className="font-body-semibold text-sm text-foreground">{label}</Text>
    </Pressable>
  );
}

export function FilterSheet({ visible, filters, onApply, onClose }: Props) {
  const text = useTranslation().t.customer;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  const [draft, setDraft] = useState(filters);
  const [locationDenied, setLocationDenied] = useState(false);
  const [locating, setLocating] = useState(false);
  const [translateY] = useState(() => new Animated.Value(height));

  // Start from what is applied each time the sheet opens.
  if (visible && !mounted) {
    setMounted(true);
    setDraft(filters);
    setLocationDenied(false);
  }

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      Animated.spring(translateY, { toValue: 0, ...SPRING }).start();
    } else {
      Animated.timing(translateY, { toValue: height, duration: 220, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) setMounted(false);
        },
      );
    }
  }, [visible, mounted, height, translateY]);

  // Dragging the handle down closes the sheet; a short drag springs back.
  const drag = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, g) => translateY.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 120 || g.vy > 1) onClose();
          else Animated.spring(translateY, { toValue: 0, ...SPRING }).start();
        },
      }),
    [translateY, onClose],
  );

  const pickRadius = async (radiusKm?: number) => {
    setLocationDenied(false);
    if (!radiusKm) return setDraft((d) => ({ ...d, radiusKm: undefined, coords: undefined }));
    setLocating(true);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setLocationDenied(true);
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setDraft((d) => ({
        ...d,
        radiusKm,
        coords: { latitude: coords.latitude, longitude: coords.longitude },
      }));
    } catch {
      setLocationDenied(true);
    } finally {
      setLocating(false);
    }
  };

  const heading = "mb-3 mt-6 font-body-semibold text-sm text-muted";
  const backdrop = translateY.interpolate({
    inputRange: [0, height],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  return (
    <Modal visible={mounted} transparent statusBarTranslucent onRequestClose={onClose}>
      <Animated.View
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, opacity: backdrop }}
      >
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close filters"
          style={{ flex: 1, backgroundColor: "rgba(20,17,15,0.45)" }}
        />
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: height * 0.85,
          transform: [{ translateY }],
        }}
      >
        <View
          className="shrink rounded-t-3xl bg-background"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View {...drag.panHandlers} className="items-center px-6 pb-2 pt-3">
            <View className="h-1.5 w-12 rounded-full bg-border" />
            <View className="mt-4 w-full flex-row items-center justify-between">
              <Text className="font-display text-2xl text-foreground">{text.filters}</Text>
              <Pressable
                onPress={() => setDraft(NO_FILTERS)}
                hitSlop={12}
                accessibilityRole="button"
              >
                <Text className="font-body-semibold text-sm text-muted">{text.clear}</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24 }}
          >
            <View
              className={`mt-4 flex-row items-center justify-between rounded-2xl border px-4 py-3 ${draft.availableOnly ? "border-primary bg-primary-soft" : "border-border bg-surface"}`}
            >
              <Text className="flex-1 pr-3 font-body-semibold text-base text-foreground">
                {text.availableOnly}
              </Text>
              <Switch
                value={draft.availableOnly}
                onValueChange={(availableOnly) => setDraft((d) => ({ ...d, availableOnly }))}
                accessibilityLabel={text.availableOnly}
                trackColor={{ false: "#d9d1ca", true: "#ff6b00" }}
                thumbColor="#ffffff"
                ios_backgroundColor="#d9d1ca"
              />
            </View>

            <Text className={heading}>{text.category}</Text>
            <CategorySelect
              value={draft.serviceCategoryId}
              onChange={(serviceCategoryId) => setDraft((d) => ({ ...d, serviceCategoryId }))}
            />

            <Text className={heading}>{text.experience}</Text>
            <View className="flex-row flex-wrap gap-2">
              {[undefined, 1, 3, 5].map((years) => (
                <Chip
                  key={years ?? "any"}
                  label={years ? `${years}+ ${text.years}` : text.any}
                  active={draft.minExperience === years}
                  onPress={() => setDraft((d) => ({ ...d, minExperience: years }))}
                />
              ))}
            </View>

            <Text className={heading}>{text.distance}</Text>
            <View className="flex-row flex-wrap gap-2">
              {[undefined, 5, 10, 25].map((km) => (
                <Chip
                  key={km ?? "any"}
                  label={km ? `${km} ${text.km}` : text.any}
                  active={draft.radiusKm === km}
                  onPress={() => void pickRadius(km)}
                />
              ))}
            </View>
            {locationDenied && (
              <Text className="mt-2 font-body text-sm text-danger">{text.noLocation}</Text>
            )}
          </ScrollView>

          <Pressable
            onPress={() => onApply(draft)}
            disabled={locating}
            accessibilityRole="button"
            className={`mx-6 mt-6 items-center rounded-full bg-foreground py-5 active:opacity-80 ${locating ? "opacity-40" : ""}`}
          >
            <Text className="font-body-semibold text-base text-background">{text.apply}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}
