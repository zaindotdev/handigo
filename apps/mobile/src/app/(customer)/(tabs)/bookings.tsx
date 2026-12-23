import { EmptyState } from "@/components/ui/empty-state";
import { RequestCard } from "@/components/ui/request-card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { useServiceRequests, type RequestStatus } from "@/store/service-requests";
import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback } from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STATUSES: (RequestStatus | undefined)[] = [
  undefined,
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
];

export default function Bookings() {
  const { t } = useTranslation();
  const text = t.home;
  const copy = t.homeCopy;
  const { items, status, loading, failed, load, loadMore } = useServiceRequests();

  useFocusEffect(
    useCallback(() => {
      const { load, status } = useServiceRequests.getState();
      void load(status);
    }, []),
  );

  const emptyState = () => {
    if (failed) {
      return <StateCard message={text.failed} action={text.retry} onPress={() => load(status)} />;
    }
    if (!items) {
      return (
        <View className="gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </View>
      );
    }
    if (status) {
      return (
        <EmptyState
          icon="filter-outline"
          title={copy.filteredTitle}
          body={copy.filteredBody}
          action={{ label: copy.showAll, onPress: () => void load(undefined) }}
        />
      );
    }
    return (
      <EmptyState
        icon="construct-outline"
        title={copy.emptyTitle}
        body={copy.emptyBody}
        action={{ label: copy.chooseService, onPress: () => router.push("/categories" as Href) }}
      />
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }} edges={["top"]}>
      <ScreenHeader title={text.requests} />
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 12, gap: 8 }}
        >
          {STATUSES.map((value) => (
            <Pressable
              key={value ?? "all"}
              onPress={() => load(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: status === value }}
              className={`rounded-full border px-4 py-2 ${status === value ? "border-primary bg-primary-soft" : "border-border bg-surface"}`}
            >
              <Text className="font-body-semibold text-sm text-foreground">
                {value ? text[value] : text.any}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={items ?? []}
        keyExtractor={(request) => request.id}
        renderItem={({ item }) => <RequestCard request={item} />}
        ListEmptyComponent={emptyState()}
        ListFooterComponent={
          failed && items?.length ? (
            <StateCard message={text.failed} action={text.retry} onPress={loadMore} />
          ) : undefined
        }
        onEndReached={() => {
          if (!failed) void loadMore();
        }}
        onEndReachedThreshold={0.4}
        refreshing={loading && !!items}
        onRefresh={() => load(status)}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 120, gap: 12 }}
      />
    </SafeAreaView>
  );
}
