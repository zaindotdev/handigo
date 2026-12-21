import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { redirect } from "next/navigation";
import { getSession, setSession, clearSession } from "./session";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

if (!BASE_URL) {
  throw new Error(
    "NEXT_PUBLIC_BASE_URL is not configured. Set the web API URL before building.",
  );
}

const __DEV__ = process.env.NODE_ENV === "development";

if (__DEV__) {
  console.log("BASE_URL:", BASE_URL);
}

export const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // required so the httpOnly refreshToken cookie is sent/received
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(async (config) => {
  const session = getSession();
  if (session?.accessToken) {
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let isRefreshing = false;
let refreshQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function flushQueue(error: unknown, token: string | null) {
  refreshQueue.forEach(({ resolve, reject }) => {
    if (error || !token) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  refreshQueue = [];
}

function loginRouteFor() {
  return "/login";
}

async function logoutAndRedirect() {
  await clearSession();
  redirect(loginRouteFor());
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableConfig | undefined;
    const requestUrl = originalRequest?.url ?? "";
    const isPublicAuthRequest =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/oauth/exchange") ||
      requestUrl.includes("/auth/verify-email") ||
      requestUrl.includes("/auth/forgot-password") ||
      requestUrl.includes("/auth/reset-password");

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isPublicAuthRequest
    ) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshQueue.push({
          resolve: (token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(api(originalRequest));
          },
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    const session = await getSession();

    try {
      // No body, no refreshToken from session — the refresh token is httpOnly
      // and travels via cookie automatically. withCredentials is what makes
      // that happen on a cross-origin request; the backend reads it from
      // req.cookies, not req.body (see AuthController.refreshTokens).
      const { data } = await axios.post(
        `${BASE_URL}/auth/refresh`,
        {},
        { withCredentials: true },
      );

      // Backend only ever returns { accessToken } here — it rotates the
      // refresh token cookie itself via Set-Cookie, it never appears in the body.
      const newAccessToken: string = data.data.accessToken;

      await setSession({
        accessToken: newAccessToken,
        accountType: session?.accountType ?? "customer",
      });

      flushQueue(null, newAccessToken);

      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      flushQueue(refreshError, null);
      await logoutAndRedirect();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);
