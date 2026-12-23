import { AppText } from "@/components/ui/app-text";
import { api, type Envelope } from "@/lib/api";
import { useTranslation } from "@/store/language";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, View } from "react-native";

type Props = { userId: string; phone: string | null; fill?: boolean };

export function ContactActions({ userId, phone, fill }: Props) {
  const { t, isRTL } = useTranslation();
  const [opening, setOpening] = useState(false);
  const row = isRTL ? "flex-row-reverse" : "flex-row";
  const button = cn(
    row,
    "h-[44px] items-center justify-center gap-2 rounded-full px-5",
    fill && "flex-1",
  );

  async function message() {
    setOpening(true);
    try {
      const { data } = await api.post<Envelope<{ id: string }>>("/conversations", {
        targetUserId: userId,
      });
      router.push(`/(customer)/chat/${data.data.id}` as Href);
    } catch {
      Alert.alert(
        isRTL ? "چیٹ نہیں کھل سکی" : "Couldn't open chat",
        isRTL ? "دوبارہ کوشش کریں" : "Please try again.",
      );
    } finally {
      setOpening(false);
    }
  }

  return (
    <View className={cn(row, "gap-2", fill && "w-full")}>
      <Pressable
        onPress={() => void message()}
        disabled={opening}
        accessibilityRole="button"
        className={cn(button, "border border-border bg-surface active:opacity-70")}
      >
        {opening ? (
          <ActivityIndicator size="small" color="#14110f" />
        ) : (
          <Ionicons name="chatbubble-ellipses-outline" size={18} color="#14110f" />
        )}
        <AppText
          urduBold
          urduClassName="leading-[34px] pb-[6px]"
          className="font-body-semibold text-sm text-foreground"
        >
          {isRTL ? "پیغام" : "Message"}
        </AppText>
      </Pressable>

      {phone && (
        <Pressable
          onPress={() => void Linking.openURL(`tel:${phone}`)}
          accessibilityRole="button"
          className={cn(button, "bg-primary active:bg-primary-pressed")}
        >
          <Ionicons name="call" size={18} color="#14110f" />
          <AppText
            urduBold
            urduClassName="leading-[34px] pb-[6px]"
            className="font-body-semibold text-sm text-primary-foreground"
          >
            {t.customer.call}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
