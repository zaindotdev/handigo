"use client";

import React, { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { SocketContext } from "@/context/socket-context";
import { getSession, SESSION_CHANGED_EVENT } from "@/lib/session";
import { GetMeQuery } from "@/mutations/auth";

interface SocketProviderProps {
  children: React.ReactNode;
}

export default function SocketProvider({ children }: SocketProviderProps) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let activeSocket: Socket | null = null;
    let activeToken: string | null = null;
    let checkingSession = false;
    let authRetry: number | null = null;

    const disconnect = () => {
      if (authRetry !== null) window.clearTimeout(authRetry);
      authRetry = null;
      if (!activeSocket) return;
      activeSocket.removeAllListeners();
      activeSocket.disconnect();
      activeSocket = null;
      activeToken = null;
    };

    const connectForCurrentSession = () => {
      const accessToken = getSession()?.accessToken ?? null;
      if (accessToken === activeToken) return;

      disconnect();
      setSocket(null);
      setConnected(false);

      if (!accessToken) return;

      const wsUrl = process.env.NEXT_PUBLIC_WS_URL;
      if (!wsUrl) {
        console.error("NEXT_PUBLIC_WS_URL is not configured");
        return;
      }

      const nextSocket = io(wsUrl, {
        auth: { token: accessToken },
        transports: ["websocket", "polling"],
        tryAllTransports: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 500,
        reconnectionDelayMax: 5000,
        timeout: 10000,
        withCredentials: true,
      });

      activeSocket = nextSocket;
      activeToken = accessToken;

      nextSocket.on("connect", () => {
        setSocket(nextSocket);
        setConnected(true);
      });
      nextSocket.on("disconnect", () => {
        setConnected(false);
      });
      nextSocket.on("connect_error", (error) => {
        if (error.message !== "timeout") {
          console.error("Socket connection error:", error.message);
        }
        setConnected(false);
        // Socket.IO does not automatically retry a rejected authentication.
        // Let the API refresh the session, then reconnect using the current cookie.
        if (!nextSocket.active && !checkingSession) {
          checkingSession = true;
          void GetMeQuery()
            .then(() => {
              if (activeSocket !== nextSocket) return;
              connectForCurrentSession();
              if (activeSocket === nextSocket && getSession()?.accessToken) {
                authRetry = window.setTimeout(() => nextSocket.connect(), 5000);
              }
            })
            .catch(() => {
              // The API interceptor handles an expired or revoked refresh session.
            })
            .finally(() => {
              checkingSession = false;
            });
        }
      });
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "session") connectForCurrentSession();
    };

    const initialConnection = window.setTimeout(connectForCurrentSession, 0);
    window.addEventListener(SESSION_CHANGED_EVENT, connectForCurrentSession);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.clearTimeout(initialConnection);
      window.removeEventListener(SESSION_CHANGED_EVENT, connectForCurrentSession);
      window.removeEventListener("storage", handleStorage);
      disconnect();
    };
  }, []);

  return <SocketContext.Provider value={{ socket, connected }}>{children}</SocketContext.Provider>;
}
