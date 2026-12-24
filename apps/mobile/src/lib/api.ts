// src/lib/api.ts
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import * as SecureStore from "expo-secure-store";

// Includes the API prefix, e.g. https://your-api-host/api/v1
export const API_URL = process.env.EXPO_PUBLIC_API_URL;

const ACCESS_KEY = "handigo.accessToken";
const REFRESH_KEY = "handigo.refreshToken";

export type Tokens = { accessToken: string; refreshToken: string };
export type Envelope<T> = { success: true; data: T };

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: { "x-client-platform": "mobile" },
});

let accessToken: string | null = null;
let sessionExpired: () => void = () => {};

/** The auth store registers here, so this file never imports a store. */
export function onSessionExpired(handler: () => void) {
  sessionExpired = handler;
}

export async function saveTokens(tokens: Tokens) {
  accessToken = tokens.accessToken;
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, tokens.accessToken),
    SecureStore.setItemAsync(REFRESH_KEY, tokens.refreshToken),
  ]);
}

export async function clearTokens() {
  accessToken = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ]);
}

/** Loads the saved access token into memory. Resolves to false if there is none. */
export async function loadAccessToken() {
  accessToken = await SecureStore.getItemAsync(ACCESS_KEY);
  return !!accessToken;
}

export const getAccessToken = () => accessToken;

export const getRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// The server rotates refresh tokens, so concurrent 401s must share one refresh.
let refreshing: Promise<void> | null = null;

async function refreshSession() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) throw new Error("No refresh token");
  const { data } = await api.post<Envelope<Tokens>>("/auth/refresh", { refreshToken });
  await saveTokens(data.data);
}

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };

const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/oauth", "/auth/apple"];

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetryConfig | undefined;
  const skip = NO_REFRESH.some((path) => config?.url?.startsWith(path));
  if (error.response?.status !== 401 || !config || config._retried || skip) throw error;

  config._retried = true;
  try {
    refreshing ??= refreshSession().finally(() => {
      refreshing = null;
    });
    await refreshing;
  } catch (refreshError) {
    const status = axios.isAxiosError(refreshError) ? refreshError.response?.status : 401;
    // Keep the session on network or server trouble; drop it when the token is rejected.
    if (status && [400, 401, 403, 404].includes(status)) {
      await clearTokens();
      sessionExpired();
    }
    throw error;
  }
  return api(config);
});
