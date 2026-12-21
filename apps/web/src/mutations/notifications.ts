// mutations/notifications.ts
import { api } from "@/lib/api";
import { MutationResult, authHeaders, unwrap } from "./helper";

// Paths are relative to the `api` base URL (/api/v1), same as conversations.ts.

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

// Returned by the mark-as-read endpoint, which sends the full row.
export interface NotificationRecord extends NotificationItem {
  userId: string;
  updatedAt: string;
}

export interface NotificationPage {
  items: NotificationItem[];
  nextCursor: string | null;
}

export interface GetNotificationsQuery {
  /** 1 to 50, server default is 20 */
  limit?: number;
  /** `nextCursor` from the previous page */
  cursor?: string;
}

export interface NotificationPreferences {
  userId: string;
  jobs: boolean;
  bids: boolean;
  messages: boolean;
  payments: boolean;
  verification: boolean;
  marketing: boolean;
  createdAt: string;
  updatedAt: string;
}

type PreferenceFlags = Omit<
  NotificationPreferences,
  "userId" | "createdAt" | "updatedAt"
>;

// The server rejects an empty body, so the type requires at least one flag.
export type UpdateNotificationPreferencesInput = {
  [K in keyof PreferenceFlags]: Pick<PreferenceFlags, K> &
    Partial<Omit<PreferenceFlags, K>>;
}[keyof PreferenceFlags];

export type PushPlatform = "web" | "android" | "ios";

export interface RegisterPushTokenInput {
  /** ExpoPushToken[...] or ExponentPushToken[...] */
  token: string;
  platform: PushPlatform;
  /** 8 to 200 characters */
  deviceId: string;
  /** 1 to 50 characters */
  appVersion: string;
  /** Must match the signed-in user's role. Admins cannot register. */
  role: "CUSTOMER" | "TECHNICIAN";
}

export interface PushToken {
  id: string;
  userId: string;
  token: string;
  platform: PushPlatform;
  deviceId: string;
  appVersion: string;
  role: "CUSTOMER" | "TECHNICIAN";
  isActive: boolean;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export type TestNotificationType =
  | "jobs"
  | "bids"
  | "messages"
  | "payments"
  | "verification"
  | "general";

// Query keys, so every screen invalidates the same caches.
export const notificationKeys = {
  all: ["notifications"] as const,
  list: (query: GetNotificationsQuery = {}) =>
    ["notifications", "list", query] as const,
  unreadCount: ["notifications", "unread-count"] as const,
  badgeCount: ["notifications", "app-badge-count"] as const,
  preferences: ["notifications", "preferences"] as const,
};

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const getNotifications = async (
  query: GetNotificationsQuery = {},
): Promise<MutationResult<NotificationPage>> =>
  unwrap(
    api
      .get<{
        data: NotificationItem[];
        meta?: { nextCursor: string | null };
      }>("/notifications", {
        params: { limit: query.limit, cursor: query.cursor },
        headers: authHeaders(),
      })
      // The list endpoint returns the cursor in `meta`, outside `data`.
      // Fold it into `data` so `unwrap` keeps it.
      .then((response) => ({
        ...response,
        data: {
          data: {
            items: response.data.data,
            nextCursor: response.data.meta?.nextCursor ?? null,
          },
        },
      })),
  );

// Unread notifications for the signed-in user
export const getUnreadNotificationCount = async (): Promise<
  MutationResult<{ count: number }>
> =>
  unwrap(
    api.get<{ data: { count: number } }>("/notifications/unread-count", {
      headers: authHeaders(),
    }),
  );

// Unread notifications (excluding message types) plus unread conversations.
// Meant for an app icon badge.
export const getAppBadgeCount = async (): Promise<
  MutationResult<{ count: number }>
> =>
  unwrap(
    api.get<{ data: { count: number } }>("/notifications/app-badge-count", {
      headers: authHeaders(),
    }),
  );

export const markNotificationAsRead = async (
  notificationId: string,
): Promise<MutationResult<NotificationRecord>> =>
  unwrap(
    api.patch<{ data: NotificationRecord }>(
      `/notifications/${notificationId}/read`,
      {},
      { headers: authHeaders() },
    ),
  );

export const markAllNotificationsAsRead = async (): Promise<
  MutationResult<{ updated: number }>
> =>
  unwrap(
    api.post<{ data: { updated: number } }>(
      "/notifications/read-all",
      {},
      { headers: authHeaders() },
    ),
  );

// The server answers 204 with no body, so `data` is null on success.
export const deleteNotification = async (
  notificationId: string,
): Promise<MutationResult<null>> =>
  unwrap(
    api
      .delete(`/notifications/${notificationId}`, { headers: authHeaders() })
      .then((response) => ({ ...response, data: { data: null } })),
  );

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------

// Creates the default row (everything on) the first time it is read.
export const getNotificationPreferences = async (): Promise<
  MutationResult<NotificationPreferences>
> =>
  unwrap(
    api.get<{ data: NotificationPreferences }>("/notifications/preferences", {
      headers: authHeaders(),
    }),
  );

export const updateNotificationPreferences = async (
  input: UpdateNotificationPreferencesInput,
): Promise<MutationResult<NotificationPreferences>> =>
  unwrap(
    api.put<{ data: NotificationPreferences }>(
      "/notifications/preferences",
      input,
      { headers: authHeaders() },
    ),
  );

// ---------------------------------------------------------------------------
// Push tokens (used by the Expo mobile app)
// ---------------------------------------------------------------------------

export const registerPushToken = async (
  input: RegisterPushTokenInput,
): Promise<MutationResult<PushToken>> =>
  unwrap(
    api.post<{ data: PushToken }>("/notifications/push-token", input, {
      headers: authHeaders(),
    }),
  );

// Marks the token inactive. It is not deleted, so it can be reactivated.
export const unregisterPushToken = async (
  token: string,
): Promise<MutationResult<{ message: string }>> =>
  unwrap(
    api.delete<{ data: { message: string } }>("/notifications/push-token", {
      params: { token },
      headers: authHeaders(),
    }),
  );

// ---------------------------------------------------------------------------
// Development only
// ---------------------------------------------------------------------------

// This route does not exist when NODE_ENV is "production". Admins are rejected.
export const sendTestNotification = async (
  type: TestNotificationType,
): Promise<MutationResult<{ queued: boolean; type: TestNotificationType }>> =>
  unwrap(
    api.post<{ data: { queued: boolean; type: TestNotificationType } }>(
      "/notifications/test",
      { type },
      { headers: authHeaders() },
    ),
  );