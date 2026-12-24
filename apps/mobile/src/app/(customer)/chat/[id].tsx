import { AttachmentSheet } from "@/components/ui/attachments-sheet";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { MessageAttachments } from "@/components/ui/message-attachments";
import { MessageTicks } from "@/components/ui/message-ticks";
import { Skeleton } from "@/components/ui/skeleton";
import { TypingBubble } from "@/components/ui/typing-bubble";
import { VoiceNote } from "@/components/ui/voice-note";
import { VoiceRecorder } from "@/components/ui/voice-recorder";
import { MAX_BYTES, MAX_FILES, pickFiles, type LocalFile, type Source } from "@/lib/attachments";
import { sendTyping, useAppActive } from "@/lib/realtime";
import { useAuth } from "@/store/auth";
import { useTranslation } from "@/store/language";
import { useMessages, type Message } from "@/store/messages";
import { usePresence } from "@/store/presence";
import { cn } from "@/utils/cn";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface ChatCopy {
  title: string;
  body: string;
  retry: string;
  attach: string;
  record: string;
  remove: string;
  camera: string;
  photos: string;
  document: string;
  tooBig: string;
  tooMany: string;
  denied: string;
  pickFailed: string;
  online: string;
  offline: string;
  typing: string;
}

interface PendingMessage {
  content: string;
  files: LocalFile[];
}

const COPY: Record<"en" | "ur", ChatCopy> = {
  en: {
    title: "Say hello",
    body: "Describe the job and ask when they're available.",
    retry: "Try again",
    attach: "Add attachment",
    record: "Record voice message",
    remove: "Remove",
    camera: "Camera",
    photos: "Photos",
    document: "Document",
    tooBig: "Each file must be 10 MB or smaller.",
    tooMany: "You can send up to 5 files at a time.",
    denied: "Allow camera access in Settings to take a photo.",
    pickFailed: "Couldn't open that. Try again.",
    online: "Online",
    offline: "Offline",
    typing: "typing…",
  },
  ur: {
    title: "سلام کہیں",
    body: "اپنا کام بتائیں اور پوچھیں کہ وہ کب دستیاب ہیں۔",
    retry: "دوبارہ کوشش کریں",
    attach: "فائل منسلک کریں",
    record: "صوتی پیغام ریکارڈ کریں",
    remove: "ہٹائیں",
    camera: "کیمرہ",
    photos: "تصاویر",
    document: "دستاویز",
    tooBig: "ہر فائل 10 MB یا اس سے چھوٹی ہونی چاہیے۔",
    tooMany: "ایک بار میں 5 فائلیں بھیجی جا سکتی ہیں۔",
    denied: "تصویر لینے کے لیے سیٹنگز میں کیمرے کی اجازت دیں۔",
    pickFailed: "نہیں کھل سکا۔ دوبارہ کوشش کریں۔",
    online: "آن لائن",
    offline: "آف لائن",
    typing: "لکھ رہے ہیں…",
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
  const [pending, setPending] = useState<PendingMessage | null>(null);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);

  const [focused, setFocused] = useState(false);
  const appActive = useAppActive();

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      void fetchMessages(id);
      void fetchConversations(); // for the header name when opened from a profile
      const timer = setInterval(() => {
        if (AppState.currentState === "active") void fetchMessages(id);
      }, 4000);
      return () => {
        setFocused(false);
        setRecording(false); // never keep the mic open off screen
        clearInterval(timer);
      };
    }, [id, fetchMessages, fetchConversations]),
  );

  // The sender's ticks turn blue from this call, so it only runs while this
  // chat is actually on screen.
  const unseen = messages?.find((m) => m.senderId !== userId && !m.readAt)?.id;
  const markedUnread = conversation?.markedUnread;
  useEffect(() => {
    if (focused && appActive && (unseen || markedUnread)) void markRead(id);
  }, [focused, appActive, unseen, markedUnread, id, markRead]);

  const participant = conversation?.participants.find((p) => p.userId !== userId);
  const other = participant?.user;
  const isOnline = usePresence((s) => (participant ? s.online[participant.userId] : undefined));
  const isTyping = usePresence((s) => !!s.typing[id]);
  const status = isTyping
    ? copy.typing
    : isOnline === undefined
      ? undefined
      : isOnline
        ? copy.online
        : copy.offline;

  const lastTyped = useRef(0);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stopTyping = useCallback(() => {
    clearTimeout(idle.current);
    lastTyped.current = 0;
    sendTyping(id, false);
  }, [id]);

  const onChangeDraft = (value: string): void => {
    setDraft(value);
    if (!value.trim()) return stopTyping();
    // Repeat while typing, because the web app hides its bubble after 4 seconds.
    if (Date.now() - lastTyped.current > 2000) {
      lastTyped.current = Date.now();
      sendTyping(id, true);
    }
    clearTimeout(idle.current);
    idle.current = setTimeout(stopTyping, 3000);
  };

  // Leaving the chat ends the typing state.
  useFocusEffect(useCallback(() => stopTyping, [stopTyping]));

  const name = other ? `${other.firstName} ${other.lastName}` : text.title;
  const row = isRTL ? "flex-row-reverse" : "flex-row";

  const canSend = !pending && (!!draft.trim() || files.length > 0);

  const attach = async (source: Source): Promise<void> => {
    setMenuOpen(false);
    if (files.length >= MAX_FILES) return Alert.alert(copy.tooMany);
    try {
      const picked = await pickFiles(source, MAX_FILES - files.length);
      if (picked === "denied") return Alert.alert(copy.denied);
      const fitting = picked.filter((file) => (file.size ?? 0) <= MAX_BYTES);
      if (fitting.length < picked.length) Alert.alert(copy.tooBig);
      else if (files.length + fitting.length > MAX_FILES) Alert.alert(copy.tooMany);
      setFiles((current) => [...current, ...fitting].slice(0, MAX_FILES));
    } catch {
      Alert.alert(copy.pickFailed);
    }
  };

  const submit = async (): Promise<void> => {
    if (!canSend) return;
    const content = draft.trim();
    const sending = files;
    stopTyping();
    setPending({ content, files: sending });
    setDraft("");
    setFiles([]);
    setMenuOpen(false);
    setSendFailed(false);
    if (!(await send(id, content, sending))) {
      // put everything back without overwriting anything added since
      setDraft((current) => [content, current].filter(Boolean).join("\n"));
      setFiles((current) => [...sending, ...current].slice(0, MAX_FILES));
      setSendFailed(true);
    }
    setPending(null);
  };

  // A voice message goes on its own and leaves the draft untouched
  const sendVoice = async (file: LocalFile): Promise<void> => {
    setPending({ content: "", files: [file] });
    setSendFailed(false);
    if (!(await send(id, "", [file]))) {
      setFiles((current) => [...current, file].slice(0, MAX_FILES)); // kept for retry
      setSendFailed(true);
    }
    setPending(null);
  };

  const startRecording = (): void => {
    Keyboard.dismiss();
    stopTyping();
    setMenuOpen(false);
    setRecording(true);
  };

  const day = (value: string): string =>
    new Date(value).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

  const time = (value: string): string =>
    new Date(value).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });

  // message is null for the one still being sent
  const bubble = (content: string, mine: boolean, message: Message | null): ReactElement => {
    const audio = message?.attachments?.filter((a) => a.mimeType.startsWith("audio/")) ?? [];
    const others = message?.attachments?.filter((a) => !a.mimeType.startsWith("audio/")) ?? [];

    return (
      <View
        className={cn(
          "mx-4 mb-2 rounded-2xl px-3 py-2",
          mine ? "rounded-br-md bg-primary-soft" : "rounded-bl-md border border-border bg-surface",
        )}
        style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%" }}
      >
        {audio.map((a) => (
          <VoiceNote key={a.url} url={a.url} />
        ))}
        {others.length > 0 && <MessageAttachments items={others} />}
        {!message && !!pending?.files.length && (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator size="small" color="#ff6b00" />
            <Text numberOfLines={1} className="shrink font-body text-sm text-muted">
              {pending.files.map((file) => file.name).join(", ")}
            </Text>
          </View>
        )}
        {!!content && <Text className="px-1 font-body text-base text-foreground">{content}</Text>}
        <View className="mt-1 flex-row items-center gap-1 self-end">
          {message && (
            <Text className="font-body text-xs text-muted">{time(message.createdAt)}</Text>
          )}
          {mine && <MessageTicks message={message} />}
        </View>
      </View>
    );
  };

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
        <View>
          <Avatar name={name} size={40} />
          {isOnline && (
            <View className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background bg-success" />
          )}
        </View>
        <View className={cn("flex-1", isRTL && "items-end")}>
          <Text numberOfLines={1} className="font-display text-lg text-foreground">
            {name}
          </Text>
          {(status || conversation?.serviceRequest) && (
            <Text numberOfLines={1} className="font-body text-xs text-muted">
              {status && (
                <Text className={isTyping || isOnline ? "text-success" : "text-muted"}>
                  {status}
                </Text>
              )}
              {status && conversation?.serviceRequest ? " · " : ""}
              {conversation?.serviceRequest?.title}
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
        ) : messages.length === 0 && !pending && !isTyping ? (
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
            ListHeaderComponent={
              <>
                {pending && bubble(pending.content, true, null)}
                {isTyping && <TypingBubble label={`${name} ${copy.typing}`} />}
              </>
            }
            renderItem={({ item, index }) => {
              const older = messages[index + 1];
              return (
                <View>
                  {(!older || day(older.createdAt) !== day(item.createdAt)) && (
                    <Text className="my-3 text-center font-body text-xs text-muted">
                      {day(item.createdAt)}
                    </Text>
                  )}
                  {bubble(item.content, item.senderId === userId, item)}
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

        {files.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, gap: 10 }}
          >
            {files.map((file, index) => (
              <View
                key={`${file.uri}-${index}`}
                className="h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface"
              >
                {file.type.startsWith("image/") ? (
                  <Image source={{ uri: file.uri }} style={{ width: "100%", height: "100%" }} />
                ) : (
                  <View className="items-center px-1">
                    <Ionicons
                      name={
                        file.type.startsWith("audio/") ? "mic-outline" : "document-text-outline"
                      }
                      size={24}
                      color="#ff6b00"
                    />
                    <Text numberOfLines={1} className="font-body text-xs text-muted">
                      {file.name}
                    </Text>
                  </View>
                )}
                <Pressable
                  onPress={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`${copy.remove} ${file.name}`}
                  style={{ position: "absolute", top: 2, right: 2 }}
                >
                  <Ionicons name="close-circle" size={20} color="#14110f" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}

        {recording ? (
          <VoiceRecorder
            onSend={(file) => void sendVoice(file)}
            onClose={() => setRecording(false)}
          />
        ) : (
          <View className={cn(row, "items-end gap-2 px-4 py-2")}>
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setMenuOpen((open) => !open);
              }}
              accessibilityRole="button"
              accessibilityLabel={copy.attach}
              accessibilityState={{ expanded: menuOpen }}
              className="h-12 w-12 items-center justify-center rounded-full border border-border bg-surface active:opacity-70"
            >
              <Ionicons name={menuOpen ? "close" : "attach"} size={24} color="#14110f" />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={onChangeDraft}
              onFocus={() => setMenuOpen(false)}
              onBlur={stopTyping}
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
              accessibilityLabel={canSend ? text.send : copy.record}
              onPress={() => (canSend ? void submit() : startRecording())}
              disabled={!!pending}
              className={cn(
                "h-12 w-12 items-center justify-center rounded-full",
                pending ? "bg-border" : "bg-primary",
              )}
            >
              <Ionicons name={canSend ? "send" : "mic"} size={20} color="#14110f" />
            </Pressable>
          </View>
        )}

        {menuOpen && !recording && (
          <AttachmentSheet labels={copy} onPick={(source) => void attach(source)} />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
