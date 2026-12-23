import { Avatar } from "@/components/ui/avatar";
import { CategoryTile } from "@/components/ui/category-tile";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSheet } from "@/components/ui/filter-sheet";
import { ProfessionalCard } from "@/components/ui/professional-card";
import { ProfileDrawer } from "@/components/ui/profile-drawer";
import { RequestCard } from "@/components/ui/request-card";
import { SearchBox } from "@/components/ui/search-box";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { useAuth } from "@/store/auth";
import { useCustomerProfile } from "@/store/customer-profile";
import { useNearbyProfessionals } from "@/store/nearby-professionals";
import { useNotifications } from "@/store/notifications";
import { useProfessionals } from "@/store/professionals";
import { useServiceCategories } from "@/store/service-categories";
import { useServiceRequests } from "@/store/service-requests";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function SectionHeader({
  title,
  action,
  onPress,
}: {
  title: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View className="mb-4 mt-8 flex-row items-center justify-between px-6">
      <Text className="font-display text-xl text-foreground">{title}</Text>
      <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button">
        <Text className="font-body-semibold text-sm text-muted">{action}</Text>
      </Pressable>
    </View>
  );
}

const go = (path: string) => router.push(path as Href);

export default function Home() {
  const { t } = useTranslation();
  const text = { ...t.home, ...t.customer };
  const copy = t.homeCopy;
  const unread = useNotifications((s) => s.unread);
  const { people: nearby, status: nearbyStatus, fetch: fetchNearby } = useNearbyProfessionals();
  const user = useAuth((s) => s.user);
  const { profile, status } = useCustomerProfile();
  const { categories, failed: categoriesFailed, fetch: fetchCategories } = useServiceCategories();
  const { recent, recentFailed, fetchRecent } = useServiceRequests();
  const { filters, setQuery, setFilters } = useProfessionals();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);

  const load = useCallback(async () => {
    const categoriesLoad = fetchCategories();
    try {
      if (!useAuth.getState().user) await useAuth.getState().restore();
      if (useAuth.getState().user) {
        await Promise.all([
          useCustomerProfile.getState().fetch(),
          fetchRecent(),
          useNearbyProfessionals.getState().fetch(),
          useNotifications.getState().fetchUnread(),
        ]);
      }
    } catch {
      // Offline: pull to refresh retries.
    }
    await categoriesLoad;
  }, [fetchCategories, fetchRecent]);

  // Runs again when coming back, so a new request or edited profile shows up.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const openCategory = (serviceCategoryId: string) => {
    setQuery("");
    setFilters({ availableOnly: false, serviceCategoryId });
    go("/professionals");
  };

  // Clears any earlier search, so "browse" really shows everyone.
  const browseAll = () => {
    setQuery("");
    setFilters({ availableOnly: false });
    go("/professionals");
  };

  const services = () => {
    if (!categories) {
      if (categoriesFailed) {
        return (
          <View className="px-6">
            <StateCard message={text.failed} action={text.retry} onPress={fetchCategories} />
          </View>
        );
      }
      return (
        <View className="flex-row gap-4 overflow-hidden px-6">
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} className="items-center gap-2">
              <Skeleton className="h-16 w-16 rounded-2xl" />
              <Skeleton className="h-3 w-12 rounded-full" />
            </View>
          ))}
        </View>
      );
    }
    if (categories.length === 0) {
      return <Text className="px-6 font-body text-sm text-muted">{text.noServices}</Text>;
    }
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
      >
        {categories.slice(0, 6).map((c) => (
          <CategoryTile key={c.id} category={c} width={76} onPress={() => openCategory(c.id)} />
        ))}
      </ScrollView>
    );
  };

  const requests = () => {
    if (!recent) {
      if (recentFailed) {
        return <StateCard message={text.failed} action={text.retry} onPress={fetchRecent} />;
      }
      return [0, 1].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />);
    }
    const latest = recent[0];
    if (!latest) {
      return (
        <EmptyState
          icon="construct-outline"
          title={copy.emptyTitle}
          body={copy.emptyBody}
          action={{ label: copy.chooseService, onPress: () => go("/categories") }}
          secondary={{ label: copy.browse, onPress: browseAll }}
        />
      );
    }
    return <RequestCard request={latest} />;
  };

  const nearbyList = () => {
    if (nearbyStatus === "idle" || nearbyStatus === "loading") {
      return [0, 1].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />);
    }
    if (nearbyStatus === "failed") {
      return (
        <StateCard message={text.failed} action={text.retry} onPress={() => void fetchNearby()} />
      );
    }
    if (nearbyStatus === "ask" || nearbyStatus === "blocked") {
      return (
        <EmptyState
          icon="location-outline"
          title={copy.locationTitle}
          body={copy.locationBody}
          action={
            nearbyStatus === "ask"
              ? { label: copy.useLocation, onPress: () => void fetchNearby(true) }
              : { label: copy.openSettings, onPress: () => void Linking.openSettings() }
          }
          secondary={{ label: copy.browse, onPress: browseAll }}
        />
      );
    }
    if (nearby.length === 0) {
      return (
        <EmptyState
          icon="people-outline"
          title={copy.noneTitle}
          body={copy.noneBody}
          action={{ label: copy.browse, onPress: browseAll }}
        />
      );
    }
    return nearby.slice(0, 3).map((pro) => <ProfessionalCard key={pro.id} pro={pro} />);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }} edges={["top"]}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#ff6b00" />
        }
        // Leaves room for the floating tab bar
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
            onPress={() => go("/notifications")}
            disabled={!user}
            accessibilityRole="button"
            accessibilityLabel={unread ? `${copy.notifications}: ${unread}` : copy.notifications}
            className="mr-3 h-11 w-11 items-center justify-center rounded-full border border-border bg-surface active:bg-primary-soft"
          >
            <Ionicons name="notifications-outline" size={22} color="#14110f" />
            {unread > 0 && (
              <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1">
                <Text className="font-body-semibold text-xs text-primary-foreground">
                  {unread > 9 ? "9+" : unread}
                </Text>
              </View>
            )}
          </Pressable>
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

        <View className="mt-6 px-6">
          <SearchBox onFilters={() => setFiltersOpen(true)} onSearch={() => go("/professionals")} />
        </View>

        {status === "missing" && (
          <Pressable
            onPress={() => go("/profile")}
            accessibilityRole="button"
            className="mx-6 mt-6 rounded-2xl bg-primary-soft p-5"
          >
            <Text className="font-body-semibold text-base text-foreground">{text.complete}</Text>
            <Text className="mt-1 font-body text-sm text-muted">{text.completeBody}</Text>
          </Pressable>
        )}

        <SectionHeader
          title={text.services}
          action={text.seeAll}
          onPress={() => go("/categories")}
        />
        {services()}

        <SectionHeader title={copy.latest} action={text.seeAll} onPress={() => go("/bookings")} />
        <View className="gap-3 px-6">{requests()}</View>

        <SectionHeader title={copy.nearby} action={text.seeAll} onPress={browseAll} />
        <View className="gap-3 px-6">{nearbyList()}</View>
      </ScrollView>

      <FilterSheet
        visible={filtersOpen}
        filters={filters}
        onClose={closeFilters}
        onApply={(next) => {
          setFiltersOpen(false);
          setFilters(next);
          go("/professionals");
        }}
      />

      <ProfileDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onLogout={() => {
          setDrawerOpen(false);
          void useAuth.getState().logout();
        }}
        logoutLabel={text.logout}
        name={user ? `${user.firstName} ${user.lastName}`.trim() : ""}
        detail={profile?.address?.city ?? user?.email ?? ""}
        avatarUrl={user?.avatarUrl}
        links={[
          { label: text.profile, icon: "person-outline", path: "/profile" },
          { label: text.requests, icon: "receipt-outline", path: "/bookings" },
          { label: text.settings, icon: "settings-outline", path: "/settings" },
        ]}
      />
    </SafeAreaView>
  );
}
