import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { translations, type Language } from "@/lib/translations";

type LanguageState = {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
};

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: "en",
      setLanguage: (language) => set({ language }),
      toggleLanguage: () => set((s) => ({ language: s.language === "en" ? "ur" : "en" })),
    }),
    { name: "language", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export function useTranslation() {
  const language = useLanguageStore((s) => s.language);
  return { t: translations[language], language, isRTL: language === "ur" };
}
