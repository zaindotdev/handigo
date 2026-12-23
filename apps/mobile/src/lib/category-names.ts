import { useTranslation } from "@/store/language";

export function useCategoryName() {
  const names: Record<string, string> = useTranslation().t.categories;
  return (name: string) => names[name] ?? name;
}
