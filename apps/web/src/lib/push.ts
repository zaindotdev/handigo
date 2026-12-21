import {
  registerPushToken,
  unregisterPushToken,
} from "@/mutations/notifications";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const DEVICE_KEY = "handigo:web-device-id";
const TOKEN_KEY = "handigo:web-push-token";

export type WebPushResult =
  | "registered"
  | "unsupported"
  | "not-configured"
  | "no-permission"
  | "failed";

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
// Turns the backend's app-style deep links into real web routes.
// Keep in sync with public/sw.js.
export function toWebUrl(url?: string) {
  if (!url) return "/";

  // Strip route groups first: /(customer)/x -> /customer/x
  const path = url.replace(/^\/\((customer|technician)\)/, "/$1");

  // One notifications page for every role
  if (/^\/(?:(?:c|t|customer|technician)\/)?notifications(?:[/?#]|$)/.test(path)) {
    return "/notifications";
  }

  // Messages open the shared chat page
  const message = path.match(
    /^\/(?:c|t|customer|technician)\/messages\/([^/?#]+)/,
  );
  if (message) return `/chats/m/${message[1]}`;

  // Technician job pages are /t/service-requests/:id on the web
  const request = path.match(/^\/(?:t|technician)\/requests\/([^/?#]+)/);
  if (request) return `/t/service-requests/${request[1]}`;

  // Technician profile, including the app's (tabs) group
  if (/^\/(?:t|technician)\/(?:\(tabs\)\/)?profile(?:[/?#]|$)/.test(path)) {
    return "/t/profile";
  }

  // Customer paths and anything else: only swap the role prefix
  return path.replace(/^\/customer(?=\/|$)/, "/c").replace(/^\/technician(?=\/|$)/, "/t");
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = `handigo-web-${crypto.randomUUID()}`;
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return `handigo-web-${Date.now()}`;
  }
}

export async function registerWebPush(
  role: "CUSTOMER" | "TECHNICIAN",
): Promise<WebPushResult> {
  if (!isPushSupported()) return "unsupported";
  if (!VAPID_PUBLIC_KEY) return "not-configured";
  if (Notification.permission !== "granted") return "no-permission";

  try {
    await navigator.serviceWorker.register("/sw.js");
    const registration = await navigator.serviceWorker.ready;

    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }));

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return "failed";
    }

    // The server needs the endpoint and both keys to send a web push,
    // so the "token" is the serialized subscription.
    const token = JSON.stringify({
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    });

    const result = await registerPushToken({
      token,
      platform: "web",
      deviceId: getDeviceId(),
      appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? "web",
      role,
    });

    if (!result.success) {
      console.warn("Push token was not saved:", result.errors.form?.[0]);
      return "failed";
    }

    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {}
    return "registered";
  } catch (error) {
    console.warn("Web push registration failed:", error);
    return "failed";
  }
}

// Call on logout so this browser stops receiving the previous user's alerts.
export async function unregisterWebPush() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await unregisterPushToken(token);
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
}