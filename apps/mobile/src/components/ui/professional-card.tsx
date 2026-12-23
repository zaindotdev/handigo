// src/components/professional-card.tsx
import { ContactActions } from "@/components/ui/contact-actions";
import { AppText } from "@/components/ui/app-text";
import { useTranslation } from "@/store/language";
import type { Professional } from "@/store/professionals";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import { Pressable, View } from "react-native";
import { Avatar } from "./avatar";

const MAX_CHIPS = 3;

export function ProfessionalCard({ pro }: { pro: Professional }) {
  const { t, isRTL } = useTranslation();
  const text = t.customer;
  const name = `${pro.user.firstName} ${pro.user.lastName}`.trim();
  const rating = pro.ratings.length
    ? (pro.ratings.reduce((sum, r) => sum + r.rating, 0) / pro.ratings.length).toFixed(1)
    : null;
  const details = [
    `${pro.experienceYears} ${text.years}`,
    pro.address?.city,
    pro.distanceMeters === null ? null : `${(pro.distanceMeters / 1000).toFixed(1)} ${text.km}`,
  ].filter(Boolean);
  const extra = pro.serviceCategories.length - MAX_CHIPS;

  const row = isRTL ? "flex-row-reverse" : "flex-row";
  const align = isRTL ? "text-right" : "text-left";

  return (
    <View className="rounded-3xl border border-border bg-surface p-4">
      <Link href={`/professionals/${pro.id}`} asChild>
        <Pressable accessibilityRole="link" className="active:opacity-70">
          <View className={cn(row, "items-center gap-3")}>
            <Avatar uri={pro.user.avatarUrl} name={name} size={56} />

            <View className="flex-1">
              <View className={cn(row, "items-center gap-1")}>
                <AppText
                  numberOfLines={1}
                  urduClassName="leading-[34px]"
                  className="shrink font-body-semibold text-base text-foreground"
                >
                  {name}
                </AppText>
                {pro.verification?.status === "APPROVED" && (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color="#0f766e"
                    accessibilityLabel={text.verified}
                  />
                )}
              </View>
              <AppText
                numberOfLines={1}
                urduClassName="leading-[30px]"
                className={cn("font-body text-sm text-muted", align)}
              >
                {details.join(" · ")}
              </AppText>
            </View>

            <View
              className={cn(
                row,
                "items-center gap-1 self-start rounded-full bg-secondary-soft px-3 py-1",
              )}
            >
              {rating && <Ionicons name="star" size={12} color="#b45309" />}
              <AppText
                urduClassName="leading-[26px]"
                className="font-body-semibold text-xs text-secondary"
              >
                {rating ?? text.isNew}
              </AppText>
            </View>
          </View>

          <View className={cn(row, "mt-3 flex-wrap gap-2")}>
            {pro.serviceCategories.slice(0, MAX_CHIPS).map((c) => (
              <View key={c.name} className="rounded-full bg-primary-soft px-3 py-1">
                <AppText
                  urduClassName="leading-[28px]"
                  className="font-body text-xs text-foreground"
                >
                  {c.name}
                </AppText>
              </View>
            ))}
            {extra > 0 && (
              <View className="rounded-full border border-border px-3 py-1">
                <AppText className="font-body text-xs text-muted">+{extra}</AppText>
              </View>
            )}
          </View>
        </Pressable>
      </Link>

      <View
        className={cn(
          row,
          "mt-4 flex-wrap items-center justify-between gap-3 border-t border-border pt-3",
        )}
      >
        <View className={cn(row, "items-center gap-2")}>
          <View
            className={cn(
              "size-2 rounded-full",
              pro.availabilityStatus ? "bg-success" : "bg-neutral",
            )}
          />
          <AppText
            urduClassName="leading-[30px]"
            className={cn(
              "font-body-semibold text-sm",
              pro.availabilityStatus ? "text-success" : "text-muted",
            )}
          >
            {pro.availabilityStatus ? text.available : text.busy}
          </AppText>
        </View>

        <ContactActions userId={pro.userId} phone={pro.phone} />
      </View>
    </View>
  );
}
