import { EmptyState } from "@/components/ui/empty-state";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { useNotifications } from "@/store/notifications";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Notifications() {
  const { t } = useTranslation();
  const text = t.customer;
  const copy = t.homeCopy;
  const { items, unread, loading, failed, load, loadMore, markRead, markAllRead } =
    useNotifications();

  useFocusEffect(
    useCallback(() => {
      void useNotifications.getState().load();
    }, []),
  );

  const emptyState = () => {
    if (failed) return <StateCard message={text.failed} action={text.retry} onPress={load} />;
    if (!items) {
      return (
        <View className="gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </View>
      );
    }
    return (
      <EmptyState icon="notifications-outline" title={copy.caughtUp} body={copy.caughtUpBody} />
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={copy.notifications} />
      {unread > 0 && (
        <Pressable
          onPress={() => void markAllRead()}
          hitSlop={12}
          accessibilityRole="button"
          className="self-end px-6 pb-3"
        >
          <Text className="font-body-semibold text-sm text-muted">{copy.markAll}</Text>
        </Pressable>
      )}
      <FlatList
        data={items ?? []}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => void markRead(item.id)}
            accessibilityRole="button"
            className={`rounded-2xl border border-border p-4 ${item.readAt ? "bg-surface" : "bg-primary-soft"}`}
          >
            <Text className="font-body-semibold text-base text-foreground">{item.title}</Text>
            <Text className="mt-1 font-body text-sm text-muted">{item.body}</Text>
            <Text className="mt-2 font-body text-xs text-muted">
              {new Date(item.createdAt).toLocaleString()}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={emptyState()}
        onEndReached={() => {
          if (!failed) void loadMore();
        }}
        onEndReachedThreshold={0.4}
        refreshing={loading && !!items}
        onRefresh={load}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, gap: 12 }}
      />
    </SafeAreaView>
  );
}
