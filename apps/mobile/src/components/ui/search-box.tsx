// src/components/ui/search-box.tsx
import { Avatar } from "@/components/ui/avatar";
import { useTranslation } from "@/store/language";
import { countFilters, useProfessionals } from "@/store/professionals";
import {
  buildSuggestions,
  useSearchSuggestions,
  type Suggestion,
} from "@/store/search-suggestions";
import { useServiceCategories } from "@/store/service-categories";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ElementRef } from "react";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";

type Props = {
  onFilters: () => void;
  /** Called after a search is run, so the screen can navigate. */
  onSearch?: () => void;
};

/** Shows the typed part normally and the completion in bold, as Google does. */
function Highlight({ label, query }: { label: string; query: string }) {
  const term = query.trim().toLowerCase();
  const start = term ? label.toLowerCase().indexOf(term) : -1;
  const base = "flex-1 text-base text-foreground";

  if (start < 0) return <Text className={`${base} font-body`}>{label}</Text>;
  const end = start + term.length;
  return (
    <Text className={`${base} font-body-semibold`}>
      {label.slice(0, start)}
      <Text className="font-body text-muted">{label.slice(start, end)}</Text>
      {label.slice(end)}
    </Text>
  );
}

export function SearchBox({ onFilters, onSearch }: Props) {
  const text = useTranslation().t.customer;
  const input = useRef<ElementRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);

  const query = useProfessionals((s) => s.query);
  const filters = useProfessionals((s) => s.filters);
  const categories = useServiceCategories((s) => s.categories);
  const recent = useSearchSuggestions((s) => s.recent);
  const people = useSearchSuggestions((s) => s.people);

  const suggestions = focused ? buildSuggestions(query, { recent, people }, categories ?? []) : [];
  const count = countFilters(filters);

  const finish = () => {
    Keyboard.dismiss();
    input.current?.blur();
    onSearch?.();
  };

  const runText = (term: string) => {
    useSearchSuggestions.getState().remember(term);
    useProfessionals.getState().setQuery(term);
    void useProfessionals.getState().search();
    finish();
  };

  const pick = (item: Suggestion) => {
    if (item.kind !== "category") return runText(item.label);
    useSearchSuggestions.getState().remember(item.label);
    const { setQuery, setFilters } = useProfessionals.getState();
    setQuery("");
    setFilters({ ...filters, serviceCategoryId: item.categoryId });
    finish();
  };

  return (
    <View>
      <View className="flex-row gap-3">
        <View className="flex-1 flex-row items-center rounded-2xl border border-border bg-surface px-4">
          <Ionicons name="search" size={20} color="#6b625c" />
          <TextInput
            ref={input}
            value={query}
            onChangeText={useProfessionals.getState().setQuery}
            onFocus={() => {
              setFocused(true);
              void useSearchSuggestions.getState().load();
              void useServiceCategories.getState().fetch();
            }}
            onBlur={() => setFocused(false)}
            onSubmitEditing={() => runText(query)}
            placeholder={text.search}
            placeholderTextColor="#a89f98"
            accessibilityLabel={text.search}
            returnKeyType="search"
            autoCorrect={false}
            className="ml-3 flex-1 py-4 font-body text-base text-foreground"
          />
          {!!query && (
            <Pressable
              onPress={() => useProfessionals.getState().setQuery("")}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={text.clear}
            >
              <Ionicons name="close-circle" size={20} color="#a89f98" />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => {
            Keyboard.dismiss();
            onFilters();
          }}
          accessibilityRole="button"
          accessibilityLabel={text.filters}
          className="w-14 items-center justify-center rounded-2xl bg-foreground active:opacity-80"
        >
          <Ionicons name="options-outline" size={22} color="#faf7f4" />
          {count > 0 && (
            <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-primary">
              <Text className="font-body-semibold text-xs text-primary-foreground">{count}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {suggestions.length > 0 && (
        <View className="mt-2 overflow-hidden rounded-2xl border border-border bg-surface">
          {suggestions.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => pick(item)}
              accessibilityRole="button"
              className="flex-row items-center gap-3 px-4 py-3 active:bg-primary-soft"
            >
              {item.kind === "person" ? (
                <Avatar uri={item.avatarUrl} name={item.label} size={28} />
              ) : (
                <View className="h-7 w-7 items-center justify-center">
                  <Ionicons
                    name={item.kind === "recent" ? "time-outline" : "search-outline"}
                    size={20}
                    color="#6b625c"
                  />
                </View>
              )}
              <Highlight label={item.label} query={query} />
              {item.kind === "recent" ? (
                <Pressable
                  onPress={() => useSearchSuggestions.getState().forget(item.label)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={text.clear}
                >
                  <Ionicons name="close" size={18} color="#a89f98" />
                </Pressable>
              ) : (
                <Ionicons name="arrow-up-outline" size={18} color="#a89f98" />
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
