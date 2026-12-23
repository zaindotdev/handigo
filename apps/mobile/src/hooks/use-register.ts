import { translations } from "@/lib/translations";
import { useLanguageStore } from "@/store/language";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { homeFor, useSession } from "../store/session";

type Method = "email" | "google" | "facebook" | "apple";
export type SignupError = "nameRequired" | "invalidEmail" | "shortPassword" | "signupFailed";

export function useRegister() {
  const inFlight = useRef(false);
  const [error, setError] = useState<SignupError | null>(null);
  const [pending, setPending] = useState<Method | null>(null);

  const register = async (method: Method) => {
    if (inFlight.current) return; // blocks double taps
    inFlight.current = true;
    setError(null);
    setPending(method);
    try {
      // TODO: replace with your real signup call for `method`.
      if (!__DEV__) {
        const t = translations[useLanguageStore.getState().language].signup;
        Alert.alert(t.unavailableTitle, t.unavailableBody);
        return;
      }
      const { signIn, role } = useSession.getState();
      signIn();
      router.replace(homeFor(role));
    } catch {
      setError("signupFailed");
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  };

  return { register, pending, error, setError };
}
