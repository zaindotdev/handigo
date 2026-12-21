"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useSocket } from "@/context/socket-context";
import { GetMeQuery } from "@/mutations/auth";
import {
  notificationKeys,
  type NotificationItem,
} from "@/mutations/notifications";
import {
  getSession,
  SESSION_CHANGED_EVENT,
  type Session,
} from "@/lib/session";
import { isPushSupported, registerWebPush, toWebUrl } from "@/lib/push";
import { playNotificationSound } from "@/lib/notification-sound";
import { showNotificationToast } from "@/components/notifications/notification-toast";

const PROMPT_DISMISSED_KEY = "handigo:notification-prompt-dismissed";
const DENIED_WARNED_KEY = "handigo:notification-denied-warned";

type Permission = NotificationPermission | "unsupported";

export function NotificationsSync() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { socket } = useSocket();
  const [session, setSession] = useState<Session | null>(null);
  const [permission, setPermission] = useState<Permission>(() =>
    typeof Notification === "undefined"
      ? "unsupported"
      : Notification.permission,
  );
  const promptedRef = useRef(false);
  const registeredRef = useRef(false);

  useEffect(() => {
    const sync = () => setSession(getSession());
    sync();
    window.addEventListener(SESSION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, sync);
  }, []);

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: GetMeQuery,
    enabled: Boolean(session),
  });

  // Admins cannot register push tokens
  const role =
    me?.success && (me.data.role === "CUSTOMER" || me.data.role === "TECHNICIAN")
      ? me.data.role
      : null;

  // Ask for permission from a button press. Browsers block or silence
  // prompts that are not triggered by a user gesture.
  useEffect(() => {
    if (!role || permission === "unsupported" || promptedRef.current) return;

    if (permission === "default") {
      let dismissed = false;
      try {
        dismissed = localStorage.getItem(PROMPT_DISMISSED_KEY) === "1";
      } catch { }
      if (dismissed) return;

      promptedRef.current = true;
      toast("Turn on notifications", {
        id: "enable-notifications",
        description: "Get alerts for new offers, messages and job updates.",
        duration: Infinity,
        action: {
          label: "Enable",
          onClick: async () => {
            setPermission(await Notification.requestPermission());
          },
        },
        cancel: {
          label: "Not now",
          onClick: () => {
            try {
              localStorage.setItem(PROMPT_DISMISSED_KEY, "1");
            } catch { }
          },
        },
      });
      return;
    }

    if (permission === "denied") {
      promptedRef.current = true;
      try {
        if (sessionStorage.getItem(DENIED_WARNED_KEY)) return;
        sessionStorage.setItem(DENIED_WARNED_KEY, "1");
      } catch { }
      toast.warning(
        "Notifications are blocked. Enable them in your browser settings to get updates.",
      );
    }
  }, [role, permission]);

  // Save the push subscription once permission is granted
  useEffect(() => {
    if (!role) {
      registeredRef.current = false;
      return;
    }
    if (permission !== "granted" || registeredRef.current) return;
    if (!isPushSupported()) return;

    registeredRef.current = true;
    void registerWebPush(role);
  }, [role, permission]);

  // Live notifications while the app is open
  useEffect(() => {
    if (!socket || !role) return;

    const onCreated = (payload?: Partial<NotificationItem>) => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

      playNotificationSound();
      const title = payload?.title ?? "New notification";
      const body = payload?.body;
      const rawUrl = payload?.data?.url;
      const url = toWebUrl(typeof rawUrl === "string" ? rawUrl : undefined);

      if (document.visibilityState === "hidden" && permission === "granted") {
        const notification = new Notification(title, {
          body,
          tag: payload?.id,
        });
        notification.onclick = () => {
          window.focus();
          router.push(url);
          notification.close();
        };
        return;
      }

      showNotificationToast({
        id: payload?.id,
        type: payload?.type,
        title,
        body,
        onView: () => router.push(url),
      });
    };

    socket.on("notification.created", onCreated);
    return () => {
      socket.off("notification.created", onCreated);
    };
  }, [socket, role, permission, queryClient, router]);

  return null;
}