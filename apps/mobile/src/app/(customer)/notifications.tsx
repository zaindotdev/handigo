import { EmptyState } from "@/components/ui/empty-state";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { useNotifications, type AppNotification } from "@/store/notifications";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, SectionList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const en = {
  title: "Notifications",
  all: "All",
  unread: "Unread",
  readAll: "Read all",
  today: "Today",
  yesterday: "Yesterday",
  earlier: "Earlier",
  now: "Just now",
  minutes: "m ago",
  hours: "h ago",
  messages: "messages",
  markRead: "Mark as read",
  remove: "Delete",
  cancel: "Cancel",
  more: "More options",
  loadFailed: "Couldn't load more. Tap to retry.",
  end: "That's everything",
  failed: "Something went wrong.",
  retry: "Try again",
  emptyTitle: "You're all caught up",
  emptyBody: "Bids and updates on your requests will show up here.",
};

const ur: typeof en = {
  title: "اطلاعات",
  all: "تمام",
  unread: "نہ پڑھی ہوئی",
  readAll: "سب پڑھ لیا",
  today: "آج",
  yesterday: "کل",
  earlier: "پہلے",
  now: "ابھی",
  minutes: " منٹ پہلے",
  hours: " گھنٹے پہلے",
  messages: "پیغامات",
  markRead: "پڑھا ہوا نشان زد کریں",
  remove: "حذف کریں",
  cancel: "منسوخ کریں",
  more: "مزید اختیارات",
  loadFailed: "مزید لوڈ نہیں ہو سکا۔ دوبارہ کوشش کے لیے دبائیں۔",
  end: "بس یہی ہے",
  failed: "کچھ غلط ہو گیا۔",
  retry: "دوبارہ کوشش کریں",
  emptyTitle: "کوئی نئی اطلاع نہیں",
  emptyBody: "آپ کی درخواستوں پر بولیاں اور اپ ڈیٹس یہاں نظر آئیں گی۔",
};

type Copy = typeof en;
type Filter = "all" | "unread";
type Day = "today" | "yesterday" | "earlier";

/** One card. Several messages from the same chat on the same day share a card. */
type Row = { key: string; latest: AppNotification; ids: string[]; unreadIds: string[] };

function dayOf(date: Date): Day {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (date >= start) return "today";
  start.setDate(start.getDate() - 1);
  return date >= start ? "yesterday" : "earlier";
}

function timeLabel(date: Date, text: Copy) {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (dayOf(date) === "today") {
    if (minutes < 1) return text.now;
    if (minutes < 60) return `${minutes}${text.minutes}`;
    return `${Math.floor(minutes / 60)}${text.hours}`;
  }
  if (dayOf(date) === "yesterday") {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { day: "numeric", month: "short" });
}

function toSections(items: AppNotification[], filter: Filter, text: Copy) {
  const days: Record<Day, Map<string, Row>> = {
    today: new Map(),
    yesterday: new Map(),
    earlier: new Map(),
  };

  for (const item of items) {
    if (filter === "unread" && item.readAt) continue;
    const day = dayOf(new Date(item.createdAt));
    const chat = item.type.startsWith("MESSAGE_") ? item.data?.conversationId : undefined;
    const key = chat ? `${day}:${chat}` : item.id;
    // Items arrive newest first, so the first one seen is the latest.
    const row = days[day].get(key) ?? { key, latest: item, ids: [], unreadIds: [] };
    row.ids.push(item.id);
    if (!item.readAt) row.unreadIds.push(item.id);
    days[day].set(key, row);
  }

  return (["today", "yesterday", "earlier"] as const)
    .map((day) => ({ title: text[day], data: [...days[day].values()] }))
    .filter((section) => section.data.length > 0);
}

function iconFor(type: string): keyof typeof Ionicons.glyphMap {
  if (type.startsWith("MESSAGE_")) return "chatbubble-ellipses-outline";
  if (type.startsWith("BID_")) return "pricetag-outline";
  if (type.startsWith("RATING_")) return "star-outline";
  if (type === "JOB_COMPLETED") return "checkmark-circle-outline";
  if (type.startsWith("JOB_")) return "construct-outline";
  return "notifications-outline";
}

function openTarget(item: AppNotification) {
  const { conversationId, serviceRequestId, jobId } = item.data ?? {};
  if (conversationId) router.push(`/(customer)/chat/${conversationId}` as Href);
  else if (serviceRequestId || jobId) router.push("/bookings" as Href);
}

function Card({ row, text }: { row: Row; text: Copy }) {
  const { markRead, remove } = useNotifications.getState();
  const { latest, ids, unreadIds } = row;
  const isUnread = unreadIds.length > 0;
  const title = ids.length > 1 ? `${ids.length} ${text.messages}` : latest.title;
  const readRow = () => unreadIds.forEach((id) => void markRead(id));

  const options = () =>
    Alert.alert(title, undefined, [
      { text: text.cancel, style: "cancel" },
      ...(isUnread ? [{ text: text.markRead, onPress: readRow }] : []),
      { text: text.remove, style: "destructive" as const, onPress: () => void remove(ids) },
    ]);

  return (
    <Pressable
      onPress={() => {
        readRow();
        openTarget(latest);
      }}
      onLongPress={options}
      accessibilityRole="button"
      className={`mb-3 flex-row gap-3 rounded-2xl border p-4 active:opacity-80 ${
        isUnread ? "border-primary bg-primary-soft" : "border-border bg-surface"
      }`}
    >
      <View
        className={`h-11 w-11 items-center justify-center rounded-full ${
          isUnread ? "bg-surface" : "bg-primary-soft"
        }`}
      >
        <Ionicons name={iconFor(latest.type)} size={22} color="#ff6b00" />
      </View>

      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="flex-1 font-body-semibold text-base text-foreground">
            {title}
          </Text>
          {isUnread && <View className="h-2 w-2 rounded-full bg-primary" />}
        </View>
        <Text numberOfLines={2} className="mt-1 font-body text-sm text-muted">
          {latest.body}
        </Text>
        <Text className="mt-2 font-body text-xs text-muted">
          {timeLabel(new Date(latest.createdAt), text)}
        </Text>
      </View>

      <Pressable
        onPress={options}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={text.more}
        className="self-end"
      >
        <Ionicons name="ellipsis-horizontal" size={20} color="#6b625c" />
      </Pressable>
    </Pressable>
  );
}

export default function Notifications() {
  const { isRTL } = useTranslation();
  const text = isRTL ? ur : en;
  const { items, unread, loading, failed, loadingMore, moreFailed, nextCursor } =
    useNotifications();
  const { load, loadMore, markAllRead } = useNotifications.getState();
  const [filter, setFilter] = useState<Filter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const sections = useMemo(() => toSections(items ?? [], filter, text), [items, filter, text]);

  useFocusEffect(
    useCallback(() => {
      void useNotifications.getState().load();
    }, []),
  );

  // Unread ones can sit on later pages, so fetch until the list has enough to scroll.
  const loadedUnread = items?.filter((n) => !n.readAt).length ?? 0;
  const needsMore =
    filter === "unread" && !!nextCursor && loadedUnread < unread && loadedUnread < 10;

  useEffect(() => {
    if (needsMore && !loading && !loadingMore && !moreFailed) void loadMore();
  }, [needsMore, loading, loadingMore, moreFailed, loadMore]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const emptyState = () => {
    if (failed) return <StateCard message={text.failed} action={text.retry} onPress={load} />;
    if (!items || needsMore) {
      return (
        <View className="gap-3 pt-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </View>
      );
    }
    return (
      <EmptyState icon="notifications-outline" title={text.emptyTitle} body={text.emptyBody} />
    );
  };

  const footer = () => {
    if (sections.length === 0) return undefined;
    if (loadingMore) return <ActivityIndicator color="#ff6b00" style={{ paddingVertical: 16 }} />;
    if (moreFailed) {
      return (
        <Pressable onPress={() => void loadMore()} accessibilityRole="button" className="py-4">
          <Text className="text-center font-body-semibold text-sm text-foreground">
            {text.loadFailed}
          </Text>
        </Pressable>
      );
    }
    if (nextCursor) return undefined;
    return <Text className="py-4 text-center font-body text-xs text-muted">{text.end}</Text>;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader
        title={text.title}
        right={
          unread > 0 ? (
            <Pressable
              onPress={() => void markAllRead()}
              hitSlop={8}
              accessibilityRole="button"
              className="flex-row items-center gap-1 rounded-full bg-primary-soft px-3 py-2 active:opacity-70"
            >
              <Ionicons name="checkmark-done" size={16} color="#b45309" />
              <Text className="font-body-semibold text-xs text-secondary">{text.readAll}</Text>
            </Pressable>
          ) : null
        }
      />

      <View className="flex-row gap-2 px-6 pb-2">
        {(["all", "unread"] as const).map((value) => {
          const active = filter === value;
          return (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              className={`rounded-full border px-4 py-2 ${
                active ? "border-foreground bg-foreground" : "border-border bg-surface"
              }`}
            >
              <Text
                className={`font-body-semibold text-sm ${active ? "text-background" : "text-foreground"}`}
              >
                {value === "all" ? text.all : text.unread}
                {value === "unread" && unread > 0 ? ` (${unread})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) => <Card row={item} text={text} />}
        renderSectionHeader={({ section }) => (
          <Text className="pb-2 pt-3 font-body-semibold text-sm text-muted">{section.title}</Text>
        )}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={emptyState()}
        ListFooterComponent={footer()}
        onEndReached={() => {
          if (!moreFailed) void loadMore();
        }}
        onEndReachedThreshold={0.4}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
      />
    </SafeAreaView>
  );
}
