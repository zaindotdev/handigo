import { AppText } from "@/components/ui/app-text";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { Logo } from "@/components/logo";
import { useTranslation } from "@/store/language";
import { cn } from "@/utils/cn";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import Animated, { FadeInDown, FadeInLeft, FadeInRight, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const SLIDES = [
  {
    image: require("@/assets/onboarding/tech-1.png"),
    object: require("@/assets/onboarding/object-1.png"),
  },
  {
    image: require("@/assets/onboarding/tech-2.png"),
    object: require("@/assets/onboarding/object-2.png"),
  },
  {
    image: require("@/assets/onboarding/tech-3.png"),
    object: require("@/assets/onboarding/object-3.png"),
  },
];

function Chip({ label, className, delay }: { label: string; className: string; delay: number }) {
  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={{ position: "absolute", width: "100%", height: "100%" }}
      pointerEvents="none"
    >
      <View
        className={cn(
          "absolute h-10 justify-center rounded-full border border-border bg-surface px-4",
          className,
        )}
      >
        <AppText
          urduClassName="leading-[34px]"
          className="font-body-semibold text-xs text-foreground"
        >
          {label}
        </AppText>
      </View>
    </Animated.View>
  );
}

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const { t, isRTL } = useTranslation();
  const slide = SLIDES[step];
  const copy = t.onboarding[step];
  const isLast = step === SLIDES.length - 1;

  // Change this to your actual auth route
  const finish = () => router.replace("/login");
  const next = () => (isLast ? finish() : setStep((s) => Math.min(s + 1, SLIDES.length - 1)));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <View className="flex-1 bg-background">
        <View className="h-14 flex-row items-center justify-between px-6">
          <Logo />
          <View className="flex-row items-center gap-2">
            <LanguageToggle />
            {!isLast && (
              <Pressable
                onPress={finish}
                hitSlop={12}
                accessibilityRole="button"
                className="h-9 justify-center rounded-full border border-border px-4"
              >
                <AppText
                  urduClassName="leading-[30px]"
                  className="font-body-semibold text-xs text-muted"
                >
                  {t.skip}
                </AppText>
              </Pressable>
            )}
          </View>
        </View>

        <View key={step} className="mx-6 mt-4 flex-1">
          <View className="absolute inset-x-4 bottom-0 top-10 rounded-t-[160px] rounded-b-3xl bg-primary-soft" />

          <Animated.View
            entering={(isRTL ? FadeInLeft : FadeInRight).duration(350)}
            style={{ flex: 1 }}
          >
            <Image source={slide.image} resizeMode="contain" className="h-full w-full" />
          </Animated.View>

          <View className="absolute left-0 top-6">
            <Animated.View entering={ZoomIn.delay(200)}>
              <Image source={slide.object} resizeMode="contain" className="size-20" />
            </Animated.View>
          </View>

          <Chip label={copy.chips[0]} className="right-0 top-1/3" delay={300} />
          <Chip label={copy.chips[1]} className="bottom-10 left-0" delay={450} />
        </View>

        <View className="px-6 pb-4 pt-6">
          <AppText
            urduBold
            urduClassName="text-2xl leading-[62px] pt-[7px]"
            className="text-center font-display text-3xl text-foreground"
          >
            {copy.title}
          </AppText>
          <AppText
            urduClassName="leading-[42px] pt-[5px]"
            className="mt-2 min-h-12 text-center font-body text-base leading-6 text-muted"
          >
            {copy.body}
          </AppText>

          <View
            className={cn("my-5 justify-center gap-2", isRTL ? "flex-row-reverse" : "flex-row")}
          >
            {SLIDES.map((_, i) => (
              <View
                key={i}
                className={cn("h-2 rounded-full", i === step ? "w-6 bg-primary" : "w-2 bg-border")}
              />
            ))}
          </View>

          <Pressable
            onPress={next}
            accessibilityRole="button"
            className="h-16 items-center justify-center rounded-full bg-foreground active:opacity-80"
          >
            <AppText
              urduBold
              urduClassName="leading-[40px]"
              className="font-body-semibold text-base text-background"
            >
              {isLast ? t.getStarted : t.next}
            </AppText>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
