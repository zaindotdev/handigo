import { AppText } from "@/components/ui/app-text";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useAuthenticate } from "@/hooks/use-authenticate";
import { useTranslation } from "@/store/language";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { authErrorMessage } from "../store/auth";
import { useRef, useState, type ElementRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ICON = "#6B625C";
const PLACEHOLDER = "#A89F98";

export default function LoginEmail() {
  const insets = useSafeAreaInsets();
  const { t, language, isRTL } = useTranslation();
  const passwordRef = useRef<ElementRef<typeof TextInput>>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hidden, setHidden] = useState(true);
  const { authenticate, pending, error, setError } = useAuthenticate();

  const submit = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError({ key: "invalidEmail" });
    if (password.length < 8) return setError({ key: "shortPassword" });
    authenticate("email", email.trim(), password);
  };

  const row = isRTL ? "flex-row-reverse" : "flex-row";
  const align = isRTL ? "text-right" : "text-left";
  const field = cn(row, "h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4");
  // Nastaliq only while the Urdu placeholder shows; typed values stay in the Latin font
  const input = (value: string) =>
    cn(
      "h-14 flex-1 text-base text-foreground",
      align,
      isRTL && !value ? "font-body-urdu" : "font-body",
    );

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
        <View
          className={cn(
            "flex-row items-center justify-between",
            isRTL ? "flex-row-reverse" : "flex-row",
            )}
        >
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t.login.back}
            className="size-11 items-center justify-center rounded-full border border-border bg-surface"
          >
            <Ionicons name={isRTL ? "arrow-forward" : "arrow-back"} size={20} color={ICON} />
          </Pressable>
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
          <View className={field}>
            <Ionicons name="mail-outline" size={20} color={ICON} />
            <TextInput
              className={input(email)}
              placeholder={t.login.email}
              placeholderTextColor={PLACEHOLDER}
              accessibilityLabel={t.login.email}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </View>

          <View className={field}>
            <Ionicons name="lock-closed-outline" size={20} color={ICON} />
            <TextInput
              ref={passwordRef}
              className={input(password)}
              placeholder={t.login.password}
              placeholderTextColor={PLACEHOLDER}
              accessibilityLabel={t.login.password}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={hidden}
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <Pressable
              onPress={() => setHidden((v) => !v)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={hidden ? t.login.showPassword : t.login.hidePassword}
            >
              <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={ICON} />
            </Pressable>
          </View>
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

        <Pressable
          onPress={submit}
          disabled={!!pending}
          accessibilityRole="button"
          className="mt-5 h-14 items-center justify-center rounded-full bg-foreground active:opacity-80"
        >
          {pending === "email" ? (
            <ActivityIndicator color="#FAF7F4" />
          ) : (
            <AppText
              urduBold
              urduClassName="leading-[40px]"
              className="font-body-semibold text-base text-background"
            >
              {t.login.submit}
            </AppText>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
