import { AppText } from "@/components/ui/app-text";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useAuthenticate } from "@/hooks/use-authenticate";
import { useTranslation } from "@/store/language";
import { cn } from "@/utils/cn";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { Link, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { authErrorMessage } from "../store/auth";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "@/components/logo";

const SOCIALS = [
  { id: "google", label: "Google", color: "#DB4437" },
  { id: "facebook", label: "Facebook", color: "#1877F2" },
  { id: "apple", label: "Apple", color: "#14110F" },
] as const;

export default function Login() {
  const insets = useSafeAreaInsets();
  const { t, language, isRTL } = useTranslation();
  const { authenticate, pending, error } = useAuthenticate();

  const row = isRTL ? "flex-row-reverse" : "flex-row";
  const align = isRTL ? "text-right" : "text-left";

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: insets.top + 32,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <View className="flex-row items-center justify-between">
          <Logo />
          <LanguageToggle />
        </View>

        <AppText
          urduBold
          urduClassName="text-3xl leading-[72px] pt-[8px]"
          className={cn(
            "mt-10 font-display text-4xl text-foreground",
            align,
            !isRTL && "tracking-tight",
          )}
        >
          {t.login.title}
        </AppText>
        <AppText
          urduClassName="leading-[42px]"
          className={cn("mt-2 font-body text-base text-muted", align)}
        >
          {t.login.subtitle}
        </AppText>

        <View className="mt-8 gap-3">
          <Pressable
            onPress={() => router.push("/login-email")}
            disabled={!!pending}
            accessibilityRole="button"
            className={cn(
              row,
              "h-14 w-full items-center justify-center gap-3 rounded-full bg-foreground active:opacity-80",
            )}
          >
            <Ionicons name="mail-outline" size={20} color="#FAF7F4" />
            <AppText
              urduBold
              urduClassName="leading-[40px] pb-[8px]"
              className="font-body-semibold text-base text-background"
            >
              {t.login.continueWithEmail}
            </AppText>
          </Pressable>

          <View className="my-3 flex-row items-center">
            <View className="h-px flex-1 bg-border" />
            <AppText urduClassName="leading-[34px]" className="mx-3 font-body text-sm text-muted">
              {t.login.or}
            </AppText>
            <View className="h-px flex-1 bg-border" />
          </View>

          {SOCIALS.map(({ id, label, color }) => (
            <Pressable
              key={id}
              onPress={() => authenticate(id)}
              disabled={!!pending}
              accessibilityRole="button"
              className={cn(
                row,
                "h-14 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface active:bg-primary-soft",
              )}
            >
              {pending === id ? (
                <ActivityIndicator color={color} />
              ) : (
                <>
                  <FontAwesome name={id} size={20} color={color} />
                  <AppText
                    urduClassName="leading-[40px] pb-[8px]"
                    className="font-body-semibold text-base text-foreground"
                  >
                    {t.login.socialButton(label)}
                  </AppText>
                </>
              )}
            </Pressable>
          ))}
        </View>

        {error && (
          <AppText
            accessibilityLiveRegion="polite"
            urduClassName="leading-[34px]"
            className={cn("mt-3 font-body text-sm text-danger", align)}
          >
            {"key" in error ? t.login[error.key] : authErrorMessage(error.cause, language)}
          </AppText>
        )}

        <View className={cn(row, "mt-auto items-center justify-center gap-1 pt-8")}>
          <AppText urduClassName="leading-[40px]" className="font-body text-base text-muted">
            {t.login.newHere}
          </AppText>
          <Link href="/role" asChild>
            <Pressable accessibilityRole="link">
              <AppText
                urduBold
                urduClassName="leading-[40px]"
                className="font-body-semibold text-base text-foreground underline"
              >
                {t.login.createAccount}
              </AppText>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
