"use client";

import { useEffect, useMemo, useState } from "react";
import { useSocket } from "@/context/socket-context";

export function usePresence(userIds: string[]) {
  const { socket, connected } = useSocket();
  const [online, setOnline] = useState<Record<string, boolean>>({});

  // Stable key so the effect only re-runs when the set of users changes
  const key = useMemo(() => [...new Set(userIds)].sort().join(","), [userIds]);

  useEffect(() => {
    if (!socket || !connected || !key) return;

    const ids = key.split(",");

    ids.forEach((targetUserId) => {
      socket
        .timeout(5000)
        .emit(
          "presence:check",
          { targetUserId },
          (error: Error | null, result?: { isOnline: boolean }) => {
            if (!error && result) {
              setOnline((current) => ({
                ...current,
                [targetUserId]: result.isOnline,
              }));
            }
          },
        );
    });

    const onPresenceChanged = (event: { userId: string; isOnline: boolean }) => {
      if (!ids.includes(event.userId)) return;
      setOnline((current) => ({ ...current, [event.userId]: event.isOnline }));
    };

    socket.on("presence.changed", onPresenceChanged);
    return () => {
      socket.off("presence.changed", onPresenceChanged);
    };
  }, [socket, connected, key]);

  return {
    isOnline: (userId?: string) => Boolean(userId && connected && online[userId]),
  };
}
