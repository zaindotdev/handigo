import { Logo } from "@/components/logo";
import { cn } from "@/utils/cn";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import Animated, { FadeInDown, FadeInRight, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const SLIDES = [
  {
    image: require("@/assets/onboarding/tech-1.png"),
    object: require("@/assets/onboarding/object-1.png"),
    chips: ["CNIC verified", "Skill checked"],
    title: "Get verified once",
    body: "Submit your CNIC and pass a skill check, then start bidding.",
  },
  {
    image: require("@/assets/onboarding/tech-2.png"),
    object: require("@/assets/onboarding/object-2.png"),
    chips: ["Jobs nearby", "Your price"],
    title: "Bid on jobs near you",
    body: "See what homeowners need in your area and offer your own price.",
  },
  {
    image: require("@/assets/onboarding/tech-3.png"),
    object: require("@/assets/onboarding/object-3.png"),
    chips: ["Payment held", "Both confirm"],
    title: "Get paid when it's done",
    body: "Payment is released after you and the homeowner both confirm the work.",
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
        className={cn("absolute rounded-full border border-border bg-surface px-4 py-2", className)}
      >
        <Text className="font-body-semibold text-xs text-foreground">{label}</Text>
      </View>
    </Animated.View>
  );
}

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  // Change this to your actual auth route
  const finish = () => router.replace("/login");
  const next = () => (isLast ? finish() : setStep((s) => Math.min(s + 1, SLIDES.length - 1)));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <View className="flex-1 bg-background">
        <View className="h-14 flex-row items-center justify-between px-6">
          <Logo />
          {!isLast && (
            <Pressable
              onPress={finish}
              hitSlop={12}
              accessibilityRole="button"
              className="rounded-full border border-border px-4 py-2"
            >
              <Text className="font-body-semibold text-xs text-muted">Skip</Text>
            </Pressable>
          )}
        </View>

        <View key={step} className="mx-6 mt-4 flex-1">
          <View className="absolute inset-x-4 bottom-0 top-10 rounded-t-[160px] rounded-b-3xl bg-primary-soft" />

          <Animated.View entering={FadeInRight.duration(350)} style={{ flex: 1 }}>
            <Image
              source={slide.image}
              resizeMode="contain"
              style={{ width: "100%", height: "100%" }}
            />
          </Animated.View>

          <Animated.View
            entering={ZoomIn.delay(200)}
            style={{ position: "absolute", left: 0, top: 24 }}
          >
            <Image source={slide.object} resizeMode="contain" style={{ width: 80, height: 80 }} />
          </Animated.View>

          <Chip label={slide.chips[0]} className="right-0 top-1/3" delay={300} />
          <Chip label={slide.chips[1]} className="bottom-10 left-0" delay={450} />
        </View>

        <View className="px-6 pb-4 pt-6">
          <Text className="text-center font-display text-3xl text-foreground">{slide.title}</Text>
          <Text className="mt-2 min-h-12 text-center font-body text-base leading-6 text-muted">
            {slide.body}
          </Text>

          <View className="my-5 flex-row justify-center gap-2">
            {SLIDES.map((item, i) => (
              <View
                key={item.title}
                className={cn("h-2 rounded-full", i === step ? "w-6 bg-primary" : "w-2 bg-border")}
              />
            ))}
          </View>

          <Pressable
            onPress={next}
            accessibilityRole="button"
            className="items-center rounded-full bg-foreground py-5 active:opacity-80"
          >
            <Text className="font-body-semibold text-base text-background">
              {isLast ? "Get started" : "Next"}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
