import { AppText } from "@/components/ui/app-text";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useTranslation } from "@/store/language";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSession } from "../store/session";

type Role = "customer" | "pro";

const aspectRatio = (source: number) => {
  const { width = 4, height = 5 } = Image.resolveAssetSource(source) ?? {};
  return width / height;
};

const ROLES = [
  { id: "customer", image: require("@/assets/onboarding/customer.png") },
  { id: "pro", image: require("@/assets/onboarding/tech-2.png") },
] as const;

export default function RoleSelect() {
  const chooseRole = useSession((s) => s.chooseRole);
  const [selected, setSelected] = useState<Role | null>(null);
  const { t, isRTL } = useTranslation();
  const align = isRTL ? "text-right" : "text-left";

  const next = () => {
    if (!selected) return;
    chooseRole(selected);
    router.push("/signup");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <StatusBar style="dark" />
      <View className="flex-1 bg-background px-6 pb-4 pt-2">
        <View className="items-end">
          <LanguageToggle />
        </View>

        <AppText
          urduBold
          urduClassName="text-2xl leading-[58px]"
          className={cn(
            "mt-4 font-display text-4xl text-foreground",
            align,
            !isRTL && "tracking-tight",
          )}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {t.role.title}
        </AppText>

        <View className="mt-6 flex-1 gap-4" accessibilityRole="radiogroup">
          {ROLES.map((role, i) => {
            const active = selected === role.id;
            const copy = t.role[role.id];
            return (
              <Animated.View
                key={role.id}
                entering={FadeInDown.delay(i * 120).duration(350)}
                style={{ flex: 1 }}
              >
                <Pressable
                  onPress={() => setSelected(role.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={copy.title}
                  className={cn(
                    "flex-1 overflow-hidden rounded-3xl border-2",
                    active ? "border-primary bg-primary-soft" : "border-border bg-surface",
                  )}
                >
                  <View
                    className={cn("absolute top-4 justify-end", isRTL ? "left-0" : "right-0")}
                    pointerEvents="none"
                  >
                    <Image
                      source={role.image}
                      resizeMode="contain"
                      className="max-h-full w-full"
                      style={{ aspectRatio: aspectRatio(role.image) }}
                    />
                  </View>

                  <View className={cn("w-[55%] p-5", isRTL ? "items-end self-end" : "items-start")}>
                    <Ionicons
                      name={active ? "checkmark-circle" : "ellipse-outline"}
                      size={28}
                      color={active ? "#ff6b00" : "#a89f98"}
                    />
                    <AppText
                      urduBold
                      urduClassName="text-xl leading-[50px]"
                      className={cn("mt-4 w-full font-display text-2xl text-foreground", align)}
                    >
                      {copy.title}
                    </AppText>
                    <AppText
                      urduClassName="leading-[34px]"
                      className={cn("mt-2 w-full font-body text-sm leading-5 text-muted", align)}
                    >
                      {copy.body}
                    </AppText>
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        <Pressable
          onPress={next}
          disabled={!selected}
          accessibilityRole="button"
          accessibilityState={{ disabled: !selected }}
          className={cn(
            "mt-6 h-16 items-center justify-center rounded-full bg-foreground active:opacity-80",
            !selected && "opacity-40",
          )}
        >
          <AppText
            urduBold
            urduClassName="leading-[40px] pb-[8px]"
            className="font-body-semibold text-base text-background"
          >
            {t.role.continue}
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
