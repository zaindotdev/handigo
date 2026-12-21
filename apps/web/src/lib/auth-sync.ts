const CHANNEL_NAME = "handigo-auth";
const STORAGE_KEY = "handigo:logout";

/* Tell every other open tab that this user logged out. */
export function broadcastLogout() {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage({ type: "logout" });
      channel.close();
    }
  } catch {}

  // Fallback for browsers without BroadcastChannel. The storage event fires
  // in every other tab when this key changes.
  try {
    localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {}
}

/* Run `handler` when another tab logs out. Returns an unsubscribe function. */
export function subscribeToRemoteLogout(handler: () => void) {
  let last = 0;

  // Both channels can fire for the same logout, so ignore repeats
  const run = () => {
    const now = Date.now();
    if (now - last < 1500) return;
    last = now;
    handler();
  };

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === "logout") run();
      };
    }
  } catch {}

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY && event.newValue) run();
  };
  window.addEventListener("storage", onStorage);

  return () => {
    channel?.close();
    window.removeEventListener("storage", onStorage);
  };
}
