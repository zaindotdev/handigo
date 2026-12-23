import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Notice, ProfessionalCard, RequestCard } from "@/components/ui/cards";
import { FilterSheet } from "@/components/ui/filter-sheet";
import { ServiceTile } from "@/components/ui/service-tile";
import { Avatar } from "@/components/ui/avatar";
import { ProfileDrawer } from "@/components/ui/profile-drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/store/language";
import { useAuth } from "@/store/auth";
import { useCategories } from "@/store/categories";
import { useCustomerProfile } from "@/store/customer-profile";
import { useProfessionals } from "@/store/professionals";
import { useServiceRequests } from "@/store/service-requests";

export default function Home() {
  const { t } = useTranslation();
  const text = t.home;
  const user = useAuth((s) => s.user);
  const { profile, status, fetch: fetchProfile } = useCustomerProfile();
  const categories = useCategories();
  const pros = useProfessionals();
  const requests = useServiceRequests();

  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const filterCount = Object.values(pros.filters).filter((v) => v !== undefined).length;
  const searching = focused || query.trim() !== "" || filterCount > 0;

  const loadAll = useCallback(async () => {
    const account = async () => {
      if (!useAuth.getState().user) await useAuth.getState().restore();
      if (!useAuth.getState().user) return;
      await Promise.all([fetchProfile(), useServiceRequests.getState().fetch()]);
    };
    // Offline errors are swallowed here; pull to refresh retries.
    await Promise.all([useCategories.getState().fetch(), account().catch(() => undefined)]);
  }, [fetchProfile]);

  useEffect(() => void loadAll(), [loadAll]);

  useEffect(() => {
    if (searching && user) void useProfessionals.getState().fetch();
  }, [searching, user]);

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([loadAll(), searching ? pros.fetch() : undefined]);
    setRefreshing(false);
  };

  // The search API has no text query yet, so names and services are matched here.
  const needle = query.trim().toLowerCase();
  const matches = pros.items?.filter((p) =>
    [p.user.firstName, p.user.lastName, p.bio, ...p.serviceCategories.map((c) => c.name)]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );

  const chosenCategory = categories.items?.find((c) => c.id === pros.filters.serviceCategoryId);
  const filterButtons = [
    chosenCategory?.name ?? text.service,
    pros.filters.minExperience ? `${pros.filters.minExperience}+ ${text.years}` : text.experience,
    text.available,
  ];
  const active = [!!chosenCategory, !!pros.filters.minExperience, !!pros.filters.available];

  const heading = (title: string, onMore?: () => void) => (
    <View className="mb-4 mt-8 flex-row items-center justify-between px-6">
      <Text className="font-display text-xl text-foreground">{title}</Text>
      {onMore && (
        <Pressable onPress={onMore} hitSlop={12} accessibilityRole="button">
          <Text className="font-body-semibold text-sm text-muted">{text.more}</Text>
        </Pressable>
      )}
    </View>
  );

  const loadingBlock = (
    <View className="px-6">
      <Skeleton className="h-20 w-full rounded-2xl" />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }} edges={["top"]}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#ff6b00" />
        }
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        <View className="flex-row items-center justify-between px-6 pt-4">
          <View className="flex-1 pr-4">
            {user ? (
              <Text className="font-body text-sm text-muted">
                {text.hello}, {user.firstName}
              </Text>
            ) : (
              <Skeleton className="h-4 w-28 rounded-full" />
            )}
            <Text className="mt-1 font-display text-2xl text-foreground">{text.heading}</Text>
          </View>
          <Pressable
            onPress={() => setDrawerOpen(true)}
            disabled={!user}
            accessibilityRole="button"
            accessibilityLabel={text.profile}
          >
            {user ? (
              <Avatar uri={user.avatarUrl} name={user.firstName} />
            ) : (
              <Skeleton className="h-11 w-11 rounded-full" />
            )}
          </Pressable>
        </View>

        <View className="mx-6 mt-5 flex-row items-center rounded-2xl border border-border bg-surface px-4">
          <Ionicons name="search-outline" size={20} color="#8a8a8a" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={text.search}
            placeholderTextColor="#8a8a8a"
            returnKeyType="search"
            autoCorrect={false}
            className="ml-3 h-12 flex-1 font-body text-foreground"
          />
          {(query !== "" || filterCount > 0) && (
            <Pressable
              onPress={() => {
                setQuery("");
                pros.setFilters({});
              }}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={text.clear}
            >
              <Ionicons name="close-circle" size={20} color="#8a8a8a" />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 24, gap: 8, paddingTop: 12 }}
        >
          {filterButtons.map((label, i) => (
            <Pressable
              key={i}
              onPress={() => setSheetOpen(true)}
              accessibilityRole="button"
              className={`flex-row items-center gap-1 rounded-full border px-4 py-2 ${active[i] ? "border-foreground bg-primary-soft" : "border-border bg-surface"}`}
            >
              <Text className="font-body-semibold text-xs text-foreground">{label}</Text>
              <Ionicons name="chevron-down" size={14} color="#8a8a8a" />
            </Pressable>
          ))}
        </ScrollView>

        {searching ? (
          <View className="mt-6">
            {pros.failed ? (
              <Notice message={text.failed} onRetry={pros.fetch} />
            ) : !matches ? (
              loadingBlock
            ) : matches.length === 0 ? (
              <Notice message={text.none} />
            ) : (
              matches.map((p) => <ProfessionalCard key={p.id} pro={p} />)
            )}
          </View>
        ) : (
          <>
            {status === "missing" && (
              <View className="mx-6 mt-6 rounded-2xl bg-primary-soft p-5">
                <Text className="font-body-semibold text-base text-foreground">
                  {text.complete}
                </Text>
                <Text className="mt-1 font-body text-sm text-muted">{text.completeBody}</Text>
              </View>
            )}

            {heading(
              text.services,
              categories.items?.length ? () => router.push("/services") : undefined,
            )}
            {categories.items?.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
              >
                {categories.items.slice(0, 6).map((c) => (
                  <ServiceTile key={c.id} category={c} width={76} />
                ))}
              </ScrollView>
            ) : categories.items ? (
              <Notice message={text.empty} />
            ) : categories.failed ? (
              <Notice message={text.failed} onRetry={categories.fetch} />
            ) : (
              loadingBlock
            )}

            {heading(
              text.recent,
              requests.items?.length ? () => router.push("/requests") : undefined,
            )}
            {requests.items?.length ? (
              requests.items.slice(0, 3).map((r) => <RequestCard key={r.id} request={r} />)
            ) : requests.items ? (
              <Notice message={text.empty} />
            ) : requests.failed ? (
              <Notice message={text.failed} onRetry={requests.fetch} />
            ) : (
              loadingBlock
            )}
          </>
        )}
      </ScrollView>

      <FilterSheet
        visible={sheetOpen}
        value={pros.filters}
        onClose={() => setSheetOpen(false)}
        onApply={pros.setFilters}
      />

      <ProfileDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onLogout={() => {
          setDrawerOpen(false);
          // Clear cached data so the next account never sees it.
          useServiceRequests.getState().reset();
          useProfessionals.getState().reset();
          void useAuth.getState().logout();
        }}
        logoutLabel={text.logout}
        name={user ? `${user.firstName} ${user.lastName}`.trim() : ""}
        detail={profile?.address?.city ?? user?.email ?? ""}
        avatarUrl={user?.avatarUrl}
        links={[
          { label: text.profile, icon: "person-outline", path: "/profile" },
          { label: text.requests, icon: "receipt-outline", path: "/requests" },
          { label: text.settings, icon: "settings-outline", path: "/settings" },
        ]}
      />
    </SafeAreaView>
  );
}
