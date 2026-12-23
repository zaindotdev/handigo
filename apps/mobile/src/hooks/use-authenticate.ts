import { router } from "expo-router";
import { useRef, useState } from "react";
import { useAuth, type SocialProvider } from "../store/auth";
import { homeFor, useSession } from "../store/session";

type Method = "email" | SocialProvider;
// keys (not strings) for local errors, so they follow a language switch
export type LoginError = { key: "invalidEmail" | "shortPassword" } | { cause: unknown };

export function useAuthenticate() {
  const inFlight = useRef(false);
  const [error, setError] = useState<LoginError | null>(null);
  const [pending, setPending] = useState<Method | null>(null);

  const authenticate = async (method: Method, email = "", password = "") => {
    if (inFlight.current) return; // blocks double taps
    inFlight.current = true;
    setError(null);
    setPending(method);
    try {
      const { login, socialLogin } = useAuth.getState();
      const picked = useSession.getState().role;
      const user =
        method === "email"
          ? await login(email.trim(), password)
          : await socialLogin(method, picked === "pro" ? "TECHNICIAN" : "CUSTOMER");

      if (!user) return;

      const sessionRole = user.role === "TECHNICIAN" ? "pro" : "customer";

      useSession.setState({ role: sessionRole });

      const { signIn } = useSession.getState();
      signIn();
      router.replace(homeFor(sessionRole));
    } catch (e) {
      setError({ cause: e });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  };

  return { authenticate, pending, error, setError };
}
