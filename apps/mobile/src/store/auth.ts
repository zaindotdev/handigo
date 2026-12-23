// src/store/auth.ts
import {
  API_URL,
  api,
  clearTokens,
  getRefreshToken,
  loadAccessToken,
  onSessionExpired,
  saveTokens,
  type Envelope,
  type Tokens,
} from "@/lib/api";
import { translations, type Language } from "@/lib/translations";
import { useLanguageStore } from "@/store/language";
import { useSession } from "@/store/session";
import axios from "axios";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { create } from "zustand";

// Must match MOBILE_APP_SCHEME on the server and "scheme" in app.json
const OAUTH_REDIRECT = "handigo://oauth/callback";

export type Role = "CUSTOMER" | "TECHNICIAN" | "ADMIN";
export type SocialProvider = "google" | "facebook" | "apple";
export type SignupRole = Exclude<Role, "ADMIN">;

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  role: Role;
  status: string;
  hadOnboarded: boolean;
  authProvider: string;
};

type Session = Tokens & { user: User };

type AuthErrorKey = keyof (typeof translations)["en"]["authErrors"];

/** Carries a translation key, so the text is picked when it is shown. */
class AuthError extends Error {
  constructor(public key: AuthErrorKey) {
    super(translations.en.authErrors[key]);
  }
}

export function authErrorMessage(
  error: unknown,
  language: Language = useLanguageStore.getState().language,
): string {
  const text = translations[language].authErrors;
  if (error instanceof AuthError) return text[error.key];
  if (axios.isAxiosError(error)) {
    if (!error.response) return text.network;
    if (error.response.status === 429) return text.tooMany;
    // Server messages are English only, so Urdu maps by status instead
    if (language === "en") {
      const body = error.response.data as { error?: { message?: string }; message?: string };
      return body?.error?.message ?? body?.message ?? text.generic;
    }
    const badLogin = error.response.status === 401 && error.config?.url === "/auth/login";
    return badLogin ? text.wrongCredentials : text.generic;
  }
  return language === "en" && error instanceof Error ? error.message : text.generic;
}

const OAUTH_ERRORS: Record<string, AuthErrorKey> = {
  account_exists: "accountExists",
  no_account: "noAccount",
  email_required: "emailRequired",
  failed: "socialFailed",
};

/** Resolves to null when the user closes the browser or cancels. */
async function browserLogin(provider: SocialProvider, role: SignupRole): Promise<Session | null> {
  const url = `${API_URL}/auth/oauth/${provider}?client=mobile&intent=login&role=${role}`;
  const result = await WebBrowser.openAuthSessionAsync(url, OAUTH_REDIRECT);
  if (result.type !== "success") return null;

  const { queryParams } = Linking.parse(result.url);
  const oauthError = queryParams?.oauthError;
  if (oauthError === "cancelled") return null;
  if (typeof oauthError === "string") {
    throw new AuthError(OAUTH_ERRORS[oauthError] ?? "socialFailed");
  }
  const code = queryParams?.code;
  if (typeof code !== "string") throw new AuthError("socialFailed");

  const { data } = await api.post<Envelope<Session>>("/auth/oauth/exchange", { code });
  return data.data;
}

async function appleNativeLogin(role: SignupRole): Promise<Session | null> {
  const consent = { role, intent: "login", acceptTerms: false, ageConfirmed: false };
  const start = await api.post<Envelope<{ nonce: string }>>("/auth/apple/native/nonce", consent);
  const { nonce } = start.data.data;

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      nonce,
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") return null;
    throw error;
  }
  if (!credential.identityToken) throw new AuthError("socialFailed");

  const { data } = await api.post<Envelope<Session>>("/auth/apple/native", {
    ...consent,
    nonce,
    identityToken: credential.identityToken,
    firstName: credential.fullName?.givenName ?? undefined,
    lastName: credential.fullName?.familyName ?? undefined,
  });
  return data.data;
}

type AuthState = {
  user: User | null;
  /** Each login resolves to the user, or null if the person cancelled. */
  login: (email: string, password: string) => Promise<User>;
  socialLogin: (provider: SocialProvider, role: SignupRole) => Promise<User | null>;
  restore: () => Promise<void>;
  logout: () => Promise<void>;
};

export const useAuth = create<AuthState>()((set) => {
  const start = async ({ user, ...tokens }: Session) => {
    await saveTokens(tokens);
    set({ user });
    return user;
  };

  return {
    user: null,

    login: async (email, password) => {
      const { data } = await api.post<Envelope<Session>>("/auth/login", { email, password });
      return start(data.data);
    },

    socialLogin: async (provider, role) => {
      const session =
        provider === "apple" && Platform.OS === "ios"
          ? await appleNativeLogin(role)
          : await browserLogin(provider, role);
      return session ? start(session) : null;
    },

    restore: async () => {
      if (!(await loadAccessToken())) return;
      const { data } = await api.get<Envelope<User>>("/auth/me");
      set({ user: data.data });
    },

    logout: async () => {
      try {
        // Refreshes an expired access token first, so the current refresh token is revoked.
        await api.get("/auth/me");
        await api.post("/auth/logout", { refreshToken: await getRefreshToken() });
      } catch {
        // Offline or already expired: still sign out on this phone.
      }
      await clearTokens();
      set({ user: null });
      useSession.getState().signOut();
      router.replace("/login");
    },
  };
});

onSessionExpired(() => {
  useAuth.setState({ user: null });
  useSession.getState().signOut();
  router.replace("/login");
});
