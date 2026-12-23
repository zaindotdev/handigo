import { AppText } from "@/components/ui/app-text";
import { useLanguageStore } from "@/store/language";
import { cn } from "@/utils/cn";
import { Image, Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, withTiming } from "react-native-reanimated";

const FLAGS = {
  en: require("@/assets/flags/gb.png"),
  ur: require("@/assets/flags/pk.png"),
};

const TRAVEL = 40; // track 76 - thumb 30 - padding 2*2 - border 2*1

export function LanguageToggle() {
  const language = useLanguageStore((s) => s.language);
  const toggle = useLanguageStore((s) => s.toggleLanguage);
  const isUrdu = language === "ur";

  const thumbStyle = useAnimatedStyle(
    () => ({
      transform: [
        {
          translateX: withTiming(isUrdu ? TRAVEL : 0, {
            duration: 200,
            easing: Easing.out(Easing.cubic),
          }),
        },
      ],
    }),
    [isUrdu],
  );

  return (
    <Pressable
      onPress={toggle}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel="Urdu language"
      accessibilityState={{ checked: isUrdu }}
      className="h-[36px] w-[76px] justify-center rounded-full border border-border bg-surface p-[2px]"
    >
      {/* current language name, on the side the thumb isn't */}
      <View
        className={cn(
          "absolute inset-y-0 w-[38px] items-center justify-center",
          isUrdu ? "left-[2px]" : "right-[2px]",
        )}
      >
        <AppText
          urduClassName="w-full text-center leading-[30px]"
          className="font-body-semibold text-xs text-muted"
        >
          {isUrdu ? "اردو" : "EN"}
        </AppText>
      </View>

      <Animated.View style={thumbStyle}>
        <Image source={FLAGS[language]} className="size-[30px] rounded-full" />
      </Animated.View>
    </Pressable>
  );
}
