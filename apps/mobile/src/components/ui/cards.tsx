import { Ionicons } from "@expo/vector-icons";
import { Linking, Pressable, Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { useTranslation } from "@/store/language";
import type { Professional } from "@/store/professionals";
import type { ServiceRequest } from "@/store/service-requests";

export function ProfessionalCard({ pro }: { pro: Professional }) {
  const { t } = useTranslation();
  const categoryName = (name: string) => t.categories[name as keyof typeof t.categories] ?? name;
  const text = t.home;
  const average = pro.ratings.length
    ? (pro.ratings.reduce((sum, r) => sum + r.rating, 0) / pro.ratings.length).toFixed(1)
    : null;
  return (
    <View className="mx-6 mb-3 flex-row items-center rounded-2xl border border-border bg-surface p-4">
      <Avatar uri={pro.user.avatarUrl} name={pro.user.firstName} lastName={pro.user.lastName} />
      <View className="mx-3 flex-1">
        <Text className="font-body-semibold text-base text-foreground">
          {pro.user.firstName} {pro.user.lastName}
        </Text>
        <Text numberOfLines={1} className="font-body text-xs text-muted">
          {pro.serviceCategories.map((c) => categoryName(c.name)).join(", ")}
        </Text>
        <Text className="font-body text-xs text-muted">
          {average ? `★ ${average} (${pro.ratings.length}) · ` : ""}
          {pro.experienceYears} {text.years}
          {pro.availabilityStatus ? "" : ` · ${text.busy}`}
        </Text>
      </View>
      {pro.phone && (
        <Pressable
          onPress={() => void Linking.openURL(`tel:${pro.phone}`).catch(() => undefined)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${text.call} ${pro.user.firstName}`}
          className="h-11 w-11 items-center justify-center rounded-full bg-primary-soft"
        >
          <Ionicons name="call-outline" size={20} color="#ff6b00" />
        </Pressable>
      )}
    </View>
  );
}

export function RequestCard({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  const categoryName = (name: string) => t.categories[name as keyof typeof t.categories] ?? name;
  const text = t.home;
  return (
    <View className="mx-6 mb-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row justify-between gap-3">
        <Text numberOfLines={1} className="flex-1 font-body-semibold text-base text-foreground">
          {request.title}
        </Text>
        <Text className="font-body-semibold text-xs text-muted">{text[request.status]}</Text>
      </View>
      <Text className="mt-1 font-body text-xs text-muted">
        {categoryName(request.serviceCategory.name)} · Rs {Number(request.budget).toLocaleString()}
        {request.status === "PENDING" && request.bids?.length
          ? ` · ${request.bids.length} ${text.offers}`
          : ""}
      </Text>
    </View>
  );
}

export function Notice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const text = useTranslation().t.home;
  return (
    <View className="mx-6 items-center rounded-2xl border border-border bg-surface p-5">
      <Text className="text-center font-body text-sm text-muted">{message}</Text>
      {onRetry && (
        <Pressable onPress={onRetry} hitSlop={12} accessibilityRole="button">
          <Text className="mt-3 font-body-semibold text-sm text-foreground underline">
            {text.retry}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
