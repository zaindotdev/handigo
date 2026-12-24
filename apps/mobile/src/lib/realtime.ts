import { api, getAccessToken } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { useMessages } from "@/store/messages";
import { usePresence } from "@/store/presence";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { io, type Socket } from "socket.io-client";

// The realtime server (apps/ws), e.g. http://192.168.1.10:8001
const WS_URL = process.env.EXPO_PUBLIC_WS_URL;

// The web app sends "typing" only once per burst, so this has to be generous.
// Normally "stopTyping" or the message itself clears it first.
const TYPING_EXPIRY_MS = 30_000;

let socket: Socket | null = null;
let typingIn: string | null = null;
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Tells the other person that we started, are still, or stopped typing. */
export function sendTyping(conversationId: string, typing: boolean) {
  if (!socket?.connected) return;
  if (!typing && typingIn !== conversationId) return;
  typingIn = typing ? conversationId : null;
  socket.emit(typing ? "typing" : "stopTyping", { conversationId });
}

function setTyping(conversationId: string, typing: boolean) {
  clearTimeout(typingTimers.get(conversationId));
  typingTimers.delete(conversationId);
  if (typing) {
    typingTimers.set(
      conversationId,
      setTimeout(() => setTyping(conversationId, false), TYPING_EXPIRY_MS),
    );
  }
  usePresence.setState((s) => ({ typing: { ...s.typing, [conversationId]: typing } }));
}

function setOnline(userId: string, isOnline: boolean) {
  usePresence.setState((s) => ({ online: { ...s.online, [userId]: isOnline } }));
}

function clearPresence() {
  typingIn = null;
  typingTimers.forEach(clearTimeout);
  typingTimers.clear();
  usePresence.setState({ online: {}, typing: {} });
}

export function useAppActive() {
  const [active, setActive] = useState(AppState.currentState === "active");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    setActive(AppState.currentState === "active");
    return () => subscription.remove();
  }, []);

  return active;
}

/**
 * Stays connected while a signed-in user has the app open. The server marks
 * messages as delivered to whoever is connected, so we disconnect in background.
 */
export function useRealtime() {
  const userId = useAuth((s) => s.user?.id);

  useEffect(() => {
    if (!userId) return;
    if (!WS_URL) {
      console.warn("EXPO_PUBLIC_WS_URL is not set: messages will never show as delivered.");
      return;
    }

    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const client = io(WS_URL, {
      transports: ["websocket"],
      autoConnect: false,
      // Read on every attempt, so a refreshed token is picked up.
      auth: (send) => send({ token: getAccessToken() }),
    });
    socket = client;

    // Typing events only reach people who joined the chat's room, so join every
    // chat in the list. That lets the list show "typing" too.
    const joined = new Set<string>();
    const checked = new Set<string>();
    const watch = () => {
      if (!client.connected) return;
      for (const conversation of useMessages.getState().conversations ?? []) {
        if (!joined.has(conversation.id)) {
          joined.add(conversation.id);
          client.emit("conversation:join", { conversationId: conversation.id });
        }
        const other = conversation.participants.find((p) => p.userId !== userId)?.userId;
        if (other && !checked.has(other)) {
          checked.add(other);
          client.emit(
            "presence:check",
            { targetUserId: other },
            ({ isOnline }: { isOnline: boolean }) => setOnline(other, isOnline),
          );
        }
      }
    };
    const unsubscribe = useMessages.subscribe(watch);

    const connect = () => {
      if (!stopped && AppState.currentState !== "background") client.connect();
    };

    client.on("connect", () => {
      // Rooms are forgotten on every new connection.
      joined.clear();
      checked.clear();
      watch();
      void useMessages.getState().fetchConversations();
    });
    client.on("disconnect", clearPresence);
    client.on("connect_error", () => {
      // socket.io does not retry when the server rejects the token.
      if (client.active || retry) return;
      retry = setTimeout(async () => {
        retry = undefined;
        await api.get("/auth/me").catch(() => {}); // refreshes an expired token
        connect();
      }, 5000);
    });

    client.on("presence.changed", (event: { userId: string; isOnline: boolean }) =>
      setOnline(event.userId, event.isOnline),
    );
    const onTyping = (typing: boolean) => (event: { conversationId: string; userId: string }) => {
      if (event.userId !== userId) setTyping(event.conversationId, typing);
    };
    client.on("typing", onTyping(true));
    client.on("stopTyping", onTyping(false));
    client.on("message.status", (event) => useMessages.getState().applyStatus(event));
    client.on("message.created", ({ conversationId }: { conversationId: string }) => {
      setTyping(conversationId, false);
      const { threads, fetchMessages, fetchConversations } = useMessages.getState();
      if (threads[conversationId]) void fetchMessages(conversationId);
      void fetchConversations();
    });
    client.on("conversation.updated", () => void useMessages.getState().fetchUnread());

    connect();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") connect();
      else if (state === "background") {
        if (typingIn) sendTyping(typingIn, false);
        client.disconnect();
      }
    });

    return () => {
      stopped = true;
      clearTimeout(retry);
      unsubscribe();
      subscription.remove();
      client.removeAllListeners();
      client.disconnect();
      clearPresence();
      socket = null;
    };
  }, [userId]);
}
