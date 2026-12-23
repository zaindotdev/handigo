import { Avatar } from "@/components/ui/avatar";
import { ContactActions } from "@/components/ui/contact-actions";
import { AppText } from "@/components/ui/app-text";
import { ScreenHeader } from "@/components/ui/screen-header";
import { api, type Envelope } from "@/lib/api";
import { useTranslation } from "@/store/language";
import type { Professional } from "@/store/professionals";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Work = {
  id: string;
  title: string;
  category: string;
  completedAt: string | null;
  review: { rating: number; feedback: string | null; customerName: string } | null;
};
type Detail = Omit<Professional, "distanceMeters"> & { completedJobs: number; recentWork: Work[] };

const COPY = {
  en: {
    about: "About",
    work: "Recent work",
    noWork: "No completed jobs on Handigo yet.",
    noBio: "No bio added yet.",
    jobs: "jobs done",
    rating: "rating",
    experience: "experience",
    retry: "Try again",
  },
  ur: {
    about: "تعارف",
    work: "حالیہ کام",
    noWork: "ابھی تک کوئی کام مکمل نہیں ہوا۔",
    noBio: "ابھی تعارف شامل نہیں کیا گیا۔",
    jobs: "مکمل کام",
    rating: "ریٹنگ",
    experience: "تجربہ",
    retry: "دوبارہ کوشش کریں",
  },
};

export default function ProfessionalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, isRTL } = useTranslation();
  const copy = COPY[isRTL ? "ur" : "en"];
  const [pro, setPro] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get<Envelope<Detail>>(`/technician/${id}`);
      setPro(data.data);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    setPro(null);
    void load();
  }, [load]);

  const row = isRTL ? "flex-row-reverse" : "flex-row";
  const align = isRTL ? "text-right" : "text-left";
  const name = pro ? `${pro.user.firstName} ${pro.user.lastName}`.trim() : "";
  const average = pro?.ratings.length
    ? (pro.ratings.reduce((sum, r) => sum + r.rating, 0) / pro.ratings.length).toFixed(1)
    : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={name || t.customer.professionals} />

      {!pro ? (
        <View className="flex-1 items-center justify-center gap-4 px-6">
          {failed ? (
            <>
              <AppText className="font-body text-sm text-muted">{t.home.failed}</AppText>
              <Pressable
                onPress={() => void load()}
                accessibilityRole="button"
                className="rounded-full bg-primary px-6 py-3"
              >
                <AppText className="font-body-semibold text-sm text-primary-foreground">
                  {copy.retry}
                </AppText>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color="#ff6b00" />
          )}
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}>
            <View className="items-center gap-2 pt-2">
              <Avatar uri={pro.user.avatarUrl} name={name} size={96} />
              <View className={cn(row, "items-center gap-1")}>
                <AppText
                  urduClassName="leading-[40px]"
                  className="font-display text-xl text-foreground"
                >
                  {name}
                </AppText>
                {pro.verification?.status === "APPROVED" && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color="#0f766e"
                    accessibilityLabel={t.customer.verified}
                  />
                )}
              </View>
              <View className={cn(row, "items-center gap-1")}>
                {pro.address?.city && (
                  <Ionicons name="location-outline" size={14} color="#6b625c" />
                )}
                <AppText urduClassName="leading-[30px]" className="font-body text-sm text-muted">
                  {[pro.address?.city, pro.serviceCategories.map((c) => c.name).join(", ")]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
              </View>
              <AppText
                className={cn(
                  "font-body-semibold text-sm",
                  pro.availabilityStatus ? "text-success" : "text-muted",
                )}
              >
                {pro.availabilityStatus ? t.customer.available : t.customer.busy}
              </AppText>
            </View>

            <View className={cn(row, "mt-5 rounded-3xl border border-border bg-surface py-4")}>
              {[
                {
                  value: average ?? t.customer.isNew,
                  label: `${copy.rating} (${pro.ratings.length})`,
                },
                { value: String(pro.completedJobs), label: copy.jobs },
                { value: `${pro.experienceYears} ${t.customer.years}`, label: copy.experience },
              ].map((stat) => (
                <View key={stat.label} className="flex-1 items-center gap-1">
                  <AppText
                    urduClassName="leading-[36px]"
                    className="font-display text-lg text-foreground"
                  >
                    {stat.value}
                  </AppText>
                  <AppText urduClassName="leading-[28px]" className="font-body text-xs text-muted">
                    {stat.label}
                  </AppText>
                </View>
              ))}
            </View>

            <AppText
              urduClassName="leading-[40px]"
              className={cn("mt-7 font-display text-lg text-foreground", align)}
            >
              {copy.about}
            </AppText>
            <AppText
              urduClassName="leading-[34px]"
              className={cn("mt-2 font-body text-base leading-6 text-foreground", align)}
            >
              {pro.bio || copy.noBio}
            </AppText>

            <AppText
              urduClassName="leading-[40px]"
              className={cn("mt-7 font-display text-lg text-foreground", align)}
            >
              {copy.work}
            </AppText>
            {pro.recentWork.length === 0 && (
              <AppText
                urduClassName="leading-[30px]"
                className={cn("mt-2 font-body text-sm text-muted", align)}
              >
                {copy.noWork}
              </AppText>
            )}
            {pro.recentWork.map((work) => (
              <View key={work.id} className="border-b border-border py-4">
                <AppText className={cn("font-body-semibold text-base text-foreground", align)}>
                  {work.title}
                </AppText>
                <AppText className={cn("mt-1 font-body text-xs text-muted", align)}>
                  {[
                    work.category,
                    work.completedAt &&
                      new Date(work.completedAt).toLocaleDateString(isRTL ? "ur-PK" : "en-PK", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
                {work.review && (
                  <View className="mt-2 gap-1">
                    <View
                      className={cn(row, "gap-0.5")}
                      accessible
                      accessibilityLabel={`${work.review.rating} / 5`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Ionicons
                          key={n}
                          name={n <= work.review!.rating ? "star" : "star-outline"}
                          size={14}
                          color="#b45309"
                        />
                      ))}
                    </View>
                    {work.review.feedback && (
                      <AppText
                        urduClassName="leading-[30px]"
                        className={cn("font-body text-sm text-foreground", align)}
                      >
                        {work.review.feedback}
                      </AppText>
                    )}
                    <AppText className={cn("font-body text-xs text-muted", align)}>
                      {work.review.customerName}
                    </AppText>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>

          <View className="border-t border-border bg-surface px-6 py-3">
            <ContactActions userId={pro.userId} phone={pro.phone} fill />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
