import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/store/auth";
import { useTranslation } from "@/store/language";
import { useMessages } from "@/store/messages";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const COPY = {
  en: {
    title: "Say hello",
    body: "Describe the job and ask when they're available.",
    sending: "Sending",
    retry: "Try again",
  },
  ur: {
    title: "سلام کہیں",
    body: "اپنا کام بتائیں اور پوچھیں کہ وہ کب دستیاب ہیں۔",
    sending: "بھیجا جا رہا ہے",
    retry: "دوبارہ کوشش کریں",
  },
};

export default function ChatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, isRTL } = useTranslation();
  const text = t.chat;
  const copy = COPY[isRTL ? "ur" : "en"];
  const locale = isRTL ? "ur-PK" : "en-PK";
  const userId = useAuth((s) => s.user?.id);
  const messages = useMessages((s) => s.threads[id]);
  const conversation = useMessages((s) => s.conversations?.find((c) => c.id === id));
  const { hasOlder, threadFailed, fetchMessages, fetchConversations, send, markRead } =
    useMessages();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [sendFailed, setSendFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void fetchMessages(id);
      void fetchConversations(); // for the header name when opened from a profile
      const timer = setInterval(() => void fetchMessages(id), 4000);
      return () => clearInterval(timer);
    }, [id, fetchMessages, fetchConversations]),
  );

  const newest = messages?.[0]?.id;
  useEffect(() => {
    if (newest) void markRead(id);
  }, [id, newest, markRead]);

  const other = conversation?.participants.find((p) => p.userId !== userId)?.user;
  const name = other ? `${other.firstName} ${other.lastName}` : text.title;
  const row = isRTL ? "flex-row-reverse" : "flex-row";

  const submit = async () => {
    const content = draft.trim();
    if (!content || pending) return;
    setPending(content);
    setDraft("");
    setSendFailed(false);
    if (!(await send(id, content))) {
      // put the text back without overwriting anything typed since
      setDraft((current) => (current ? `${content}\n${current}` : content));
      setSendFailed(true);
    }
    setPending(null);
  };

  const day = (value: string) =>
    new Date(value).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

  const bubble = (content: string, mine: boolean, meta: string) => (
    <View
      className={cn(
        "mx-4 mb-2 rounded-2xl px-4 py-2",
        mine ? "rounded-br-md bg-primary-soft" : "rounded-bl-md border border-border bg-surface",
      )}
      style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%" }}
    >
      <Text className="font-body text-base text-foreground">{content}</Text>
      <Text className="mt-1 self-end font-body text-xs text-muted">{meta}</Text>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <View className={cn(row, "items-center gap-3 border-b border-border px-4 py-3")}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text.back}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(customer)/(tabs)/messages")
          }
          hitSlop={12}
        >
          <Ionicons name={isRTL ? "arrow-forward" : "arrow-back"} size={24} color="#14110f" />
        </Pressable>
        <Avatar name={name} size={40} />
        <View className={cn("flex-1", isRTL && "items-end")}>
          <Text numberOfLines={1} className="font-display text-lg text-foreground">
            {name}
          </Text>
          {conversation?.serviceRequest && (
            <Text numberOfLines={1} className="font-body text-xs text-muted">
              {conversation.serviceRequest.title}
            </Text>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {!messages ? (
          <View className="flex-1 justify-end gap-3 p-4">
            {threadFailed ? (
              <EmptyState
                icon="cloud-offline-outline"
                title={text.failed}
                body=""
                action={{ label: copy.retry, onPress: () => void fetchMessages(id) }}
              />
            ) : (
              <>
                <Skeleton className="h-14 w-3/5 rounded-2xl" />
                <Skeleton className="h-14 w-2/5 self-end rounded-2xl" />
                <Skeleton className="h-20 w-3/5 rounded-2xl" />
              </>
            )}
          </View>
        ) : messages.length === 0 && !pending ? (
          <View className="flex-1 justify-center px-6">
            <EmptyState icon="chatbubble-ellipses-outline" title={copy.title} body={copy.body} />
          </View>
        ) : (
          <FlatList
            inverted
            data={messages}
            keyExtractor={(m) => m.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 12 }}
            onEndReached={() => {
              if (hasOlder[id]) void fetchMessages(id, true);
            }}
            // inverted list: the header renders at the bottom
            ListHeaderComponent={pending ? bubble(pending, true, copy.sending) : undefined}
            renderItem={({ item, index }) => {
              const older = messages[index + 1];
              return (
                <View>
                  {(!older || day(older.createdAt) !== day(item.createdAt)) && (
                    <Text className="my-3 text-center font-body text-xs text-muted">
                      {day(item.createdAt)}
                    </Text>
                  )}
                  {bubble(
                    item.content || text.attachment,
                    item.senderId === userId,
                    new Date(item.createdAt).toLocaleTimeString(locale, {
                      hour: "numeric",
                      minute: "2-digit",
                    }),
                  )}
                </View>
              );
            }}
          />
        )}

        {(sendFailed || (threadFailed && messages)) && (
          <Text className="px-6 py-2 font-body text-sm text-danger">
            {sendFailed ? text.sendFailed : text.failed}
          </Text>
        )}

        <View className={cn(row, "items-end gap-2 px-4 py-2")}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={text.placeholder}
            placeholderTextColor="#6b625c"
            multiline
            maxLength={5000}
            className={cn(
              "max-h-32 min-h-12 flex-1 rounded-3xl border border-border bg-surface px-4 py-3 font-body text-base text-foreground",
              isRTL && "text-right",
            )}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={text.send}
            onPress={() => void submit()}
            disabled={!!pending || !draft.trim()}
            className={cn(
              "h-12 w-12 items-center justify-center rounded-full",
              draft.trim() ? "bg-primary" : "bg-border",
            )}
          >
            <Ionicons name="send" size={20} color="#14110f" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
