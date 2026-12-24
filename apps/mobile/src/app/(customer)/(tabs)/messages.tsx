import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { MessageTicks } from "@/components/ui/message-ticks";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { useTranslation } from "@/store/language";
import { useMessages } from "@/store/messages";
import { usePresence } from "@/store/presence";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { isAxiosError } from "axios";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState, type ComponentProps } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Conversation = NonNullable<
  ReturnType<typeof useMessages.getState>["conversations"]
>[number] & {
  pinnedAt?: string | null;
  markedUnread?: boolean;
  updatedAt: string;
};
type Patch = {
  pinnedAt?: string | null;
  markedUnread?: boolean;
  unreadCount?: number;
  removed?: boolean;
};
// No "mark as read" here: it would turn the sender's ticks blue without the chat being opened.
type Action = "pin" | "unpin" | "unread" | "delete";
type Filter = "all" | "unread" | "pinned" | "jobs";

const FILTERS: Filter[] = ["all", "unread", "pinned", "jobs"];
const COPY = {
  en: {
    showAll: "Show all chats",
    typing: "typing…",
    online: "Online",
    clear: "Clear search",
    find: "Find a professional",
    failedBody: "Check your connection and try again.",
    noMatchBody: "Try a different name or job title.",
    noUnread: "You're all caught up",
    noUnreadBody: "New messages will show here.",
    noPinned: "No pinned chats",
    noPinnedBody: "Long-press a chat to pin it. You can pin up to 3.",
    noJobs: "No job chats",
    noJobsBody: "Chats about your jobs will show here.",
    noChats: "No messages yet",
    noChatsBody: "Message a professional to start a conversation.",
    all: "All",
    unread: "Unread",
    pinned: "Pinned",
    jobs: "Jobs",
    search: "Search chats",
    noMatch: "No matching chats",
    pin: "Pin chat",
    unpin: "Unpin chat",
    markUnread: "Mark as unread",
    delete: "Delete chat",
    options: "Chat options",
    error: "Couldn't update chat",
    limit: "You can pin up to 3 chats.",
    retry: "Try again",
    cancel: "Cancel",
  },
  ur: {
    showAll: "تمام چیٹ دیکھیں",
    typing: "لکھ رہے ہیں…",
    online: "آن لائن",
    clear: "تلاش صاف کریں",
    find: "پروفیشنل تلاش کریں",
    failedBody: "اپنا انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔",
    noMatchBody: "کوئی دوسرا نام یا کام لکھیں۔",
    noUnread: "سب پیغامات پڑھ لیے گئے",
    noUnreadBody: "نئے پیغامات یہاں نظر آئیں گے۔",
    noPinned: "کوئی پن شدہ چیٹ نہیں",
    noPinnedBody: "پن کرنے کے لیے چیٹ کو دبا کر رکھیں۔",
    noJobs: "کام کی کوئی چیٹ نہیں",
    noJobsBody: "آپ کے کاموں کی چیٹ یہاں نظر آئے گی۔",
    noChats: "ابھی کوئی پیغام نہیں",
    noChatsBody: "گفتگو شروع کرنے کے لیے کسی پروفیشنل کو پیغام بھیجیں۔",
    all: "سب",
    unread: "بغیر پڑھے",
    pinned: "پن شدہ",
    jobs: "کام",
    search: "چیٹ تلاش کریں",
    noMatch: "کوئی چیٹ نہیں ملی",
    pin: "چیٹ پن کریں",
    unpin: "پن ہٹائیں",
    markUnread: "بغیر پڑھا نشان زد کریں",
    delete: "چیٹ حذف کریں",
    options: "چیٹ کے اختیارات",
    error: "چیٹ اپ ڈیٹ نہیں ہو سکی",
    limit: "آپ زیادہ سے زیادہ 3 چیٹ پن کر سکتے ہیں۔",
    retry: "دوبارہ کوشش کریں",
    cancel: "منسوخ کریں",
  },
};

const isUnread = (c: Conversation) => c.unreadCount > 0 || !!c.markedUnread;

const PATCHES: Record<Action, () => Patch> = {
  pin: () => ({ pinnedAt: new Date().toISOString() }),
  unpin: () => ({ pinnedAt: null }),
  unread: () => ({ markedUnread: true }),
  delete: () => ({ removed: true }),
};

const REQUESTS: Record<Action, (url: string) => Promise<unknown>> = {
  pin: (url) => api.put(`${url}/pin`),
  unpin: (url) => api.delete(`${url}/pin`),
  unread: (url) => api.patch(`${url}/unread`),
  delete: (url) => api.delete(url),
};

export default function Messages() {
  const { t, isRTL } = useTranslation();
  const text = t.chat;
  const copy = COPY[isRTL ? "ur" : "en"];
  const userId = useAuth((s) => s.user?.id);
  const { online, typing } = usePresence();
  const { conversations, listFailed, fetchConversations } = useMessages();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [patches, setPatches] = useState<Record<string, Patch>>({});
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [anchor, setAnchor] = useState(0);
  const { height } = useWindowDimensions();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void fetchConversations();
      const timer = setInterval(() => void fetchConversations(), 10000);
      return () => clearInterval(timer);
    }, [fetchConversations]),
  );

  const row = isRTL ? "flex-row-reverse" : "flex-row";
  const align = isRTL ? "text-right" : "text-left";

  // Server data with any in-flight changes applied on top
  const all = ((conversations ?? []) as Conversation[])
    .map((c) => ({ ...c, ...patches[c.id] }))
    .filter((c) => !c.removed)
    .sort(
      (a, b) =>
        Number(!!b.pinnedAt) - Number(!!a.pinnedAt) ||
        (a.pinnedAt && b.pinnedAt
          ? b.pinnedAt.localeCompare(a.pinnedAt)
          : b.updatedAt.localeCompare(a.updatedAt)),
    );

  const nameOf = (c: Conversation) => {
    const other = c.participants.find((p) => p.userId !== userId)?.user;
    return other ? `${other.firstName} ${other.lastName}` : text.title;
  };

  const needle = query.trim().toLowerCase();
  const visible = all.filter((c) => {
    if (filter === "unread" && !isUnread(c)) return false;
    if (filter === "pinned" && !c.pinnedAt) return false;
    if (filter === "jobs" && !c.serviceRequest) return false;
    return [nameOf(c), c.messages[0]?.content, c.serviceRequest?.title].some((value) =>
      value?.toLowerCase().includes(needle),
    );
  });

  function openMenu(conversation: Conversation, pageY: number) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAnchor(pageY);
    setSelected(conversation);
  }

  async function run(id: string, action: Action) {
    setSelected(null);
    if (patches[id]) return; // one change per chat at a time
    if (action === "pin" && all.filter((c) => c.pinnedAt).length >= 3) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(copy.limit);
      return;
    }
    setPatches((p) => ({ ...p, [id]: PATCHES[action]() }));
    try {
      await REQUESTS[action](`/conversations/${id}`);
      await fetchConversations();
    } catch (error) {
      const message = isAxiosError(error) ? error.response?.data?.error?.message : undefined;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(copy.error, message);
    } finally {
      // success: the fresh data takes over. failure: this is the rollback.
      setPatches(({ [id]: _done, ...rest }) => rest);
    }
  }

  async function refresh() {
    setRefreshing(true);
    await fetchConversations();
    setRefreshing(false);
  }

  const emptyState = () => {
    if (!conversations && !listFailed) {
      return (
        <View className="gap-3 px-6">
          {[0, 1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-[76px] rounded-2xl" />
          ))}
        </View>
      );
    }
    const showAll = { label: copy.showAll, onPress: () => setFilter("all") };
    const state: ComponentProps<typeof EmptyState> = !conversations
      ? {
          icon: "cloud-offline-outline",
          title: text.failed,
          body: copy.failedBody,
          action: { label: copy.retry, onPress: () => void refresh() },
        }
      : needle
        ? {
            icon: "search-outline",
            title: copy.noMatch,
            body: copy.noMatchBody,
            action: { label: copy.clear, onPress: () => setQuery("") },
          }
        : filter === "unread"
          ? {
              icon: "mail-open-outline",
              title: copy.noUnread,
              body: copy.noUnreadBody,
              action: showAll,
            }
          : filter === "pinned"
            ? {
                icon: "pin-outline",
                title: copy.noPinned,
                body: copy.noPinnedBody,
                action: showAll,
              }
            : filter === "jobs"
              ? {
                  icon: "briefcase-outline",
                  title: copy.noJobs,
                  body: copy.noJobsBody,
                  action: showAll,
                }
              : {
                  icon: "chatbubbles-outline",
                  title: copy.noChats,
                  body: copy.noChatsBody,
                  action: { label: copy.find, onPress: () => router.push("/professionals") },
                };

    return (
      <View className="px-6 pt-1">
        <EmptyState {...state} />
      </View>
    );
  };

  const actions: { action: Action; label: string; icon: keyof typeof Ionicons.glyphMap }[] =
    selected
      ? [
          selected.pinnedAt
            ? { action: "unpin", label: copy.unpin, icon: "pin-outline" }
            : { action: "pin", label: copy.pin, icon: "pin" },
          ...(isUnread(selected)
            ? []
            : [
                {
                  action: "unread" as const,
                  label: copy.markUnread,
                  icon: "mail-unread-outline" as const,
                },
              ]),
          { action: "delete", label: copy.delete, icon: "trash-outline" },
        ]
      : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }} edges={["top"]}>
      <Text className={cn("px-6 py-4 font-display text-2xl text-foreground", align)}>
        {text.title}
      </Text>

      <View
        className={cn(
          row,
          "mx-6 items-center gap-2 rounded-2xl border border-border bg-surface px-4",
        )}
      >
        <Ionicons name="search" size={18} color="#6b625c" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={copy.search}
          placeholderTextColor="#a89f98"
          autoCorrect={false}
          className={cn("h-[48px] flex-1 font-body text-base text-foreground", align)}
        />
        {query !== "" && (
          <Pressable
            onPress={() => setQuery("")}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color="#a89f98" />
          </Pressable>
        )}
      </View>

      <View className={cn(row, "gap-2 px-6 py-3")}>
        {FILTERS.map((key) => (
          <Pressable
            key={key}
            onPress={() => {
              void Haptics.selectionAsync();
              setFilter(key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === key }}
            className={cn(
              "rounded-full border px-4 py-2",
              filter === key ? "border-primary bg-primary-soft" : "border-border bg-surface",
            )}
          >
            <Text className="font-body-semibold text-sm text-foreground">{copy[key]}</Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor="#ff6b00"
          />
        }
        ListEmptyComponent={emptyState()}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: "/(customer)/chat/[id]", params: { id: item.id } })
            }
            onLongPress={(e) => openMenu(item, e.nativeEvent.pageY)}
            delayLongPress={300}
            // screen readers can't discover a hold, so expose it as an action
            accessibilityActions={[{ name: "longpress", label: copy.options }]}
            onAccessibilityAction={() => openMenu(item, height / 3)}
            className={cn(
              row,
              "mx-6 mb-3 items-center gap-3 rounded-2xl border border-border bg-surface p-4 active:opacity-70",
            )}
          >
            <View>
              <Avatar
                uri={item.participants.find((p) => p.userId !== userId)?.user.avatarUrl}
                name={nameOf(item)}
                size={48}
              />
              {online[item.participants.find((p) => p.userId !== userId)?.userId ?? ""] && (
                <View
                  accessibilityLabel={copy.online}
                  className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-surface bg-success"
                />
              )}
            </View>
            <View className="flex-1">
              <View className={cn(row, "items-center gap-1")}>
                {item.pinnedAt && <Ionicons name="pin" size={14} color="#b45309" />}
                <Text
                  numberOfLines={1}
                  className="shrink font-body-semibold text-base text-foreground"
                >
                  {nameOf(item)}
                </Text>
              </View>
              {typing[item.id] ? (
                <Text className={cn("mt-1 font-body-semibold text-sm text-success", align)}>
                  {copy.typing}
                </Text>
              ) : (
                <View className={cn(row, "mt-1 items-center gap-1")}>
                  {item.messages[0]?.senderId === userId && (
                    <MessageTicks message={item.messages[0]} />
                  )}
                  <Text
                    numberOfLines={1}
                    className={cn("flex-1 font-body text-sm text-muted", align)}
                  >
                    {item.messages[0]?.content ||
                      (item.messages[0]?.attachments?.length
                        ? text.attachment
                        : item.serviceRequest?.title) ||
                      ""}
                  </Text>
                </View>
              )}
            </View>
            {isUnread(item) && (
              <View className="min-w-[22px] items-center rounded-full bg-primary px-1.5 py-0.5">
                <Text className="font-body-semibold text-xs text-primary-foreground">
                  {item.unreadCount || " "}
                </Text>
              </View>
            )}
          </Pressable>
        )}
      />

      <Modal
        visible={!!selected}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelected(null)}
      >
        <Pressable
          className="absolute inset-0 bg-black/20"
          onPress={() => setSelected(null)}
          accessibilityLabel="Close"
        />
        <View
          className="absolute w-64 rounded-2xl border border-border bg-surface px-4 py-1"
          // below the finger, kept clear of the screen's bottom edge
          style={{
            top: Math.min(anchor + 8, height - 260),
            [isRTL ? "left" : "right"]: 24,
            elevation: 8,
            shadowColor: "#000",
            shadowOpacity: 0.15,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
          }}
        >
          {selected &&
            actions.map(({ action, label, icon }) => (
              <Pressable
                key={action}
                accessibilityRole="button"
                onPress={() => {
                  void Haptics.selectionAsync();
                  if (action !== "delete") return void run(selected.id, action);
                  const { id } = selected;
                  setSelected(null);
                  Alert.alert(copy.delete, nameOf(selected), [
                    { text: copy.cancel, style: "cancel" },
                    {
                      text: copy.delete,
                      style: "destructive",
                      onPress: () => void run(id, "delete"),
                    },
                  ]);
                }}
                className={cn(row, "items-center gap-3 py-3.5 active:opacity-70")}
              >
                <Ionicons
                  name={icon}
                  size={22}
                  color={action === "delete" ? "#dc2626" : "#14110f"}
                />
                <Text
                  className={cn(
                    "font-body-semibold text-base",
                    action === "delete" ? "text-danger" : "text-foreground",
                  )}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
