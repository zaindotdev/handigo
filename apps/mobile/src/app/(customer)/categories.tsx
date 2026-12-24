import { CategoryTile } from "@/components/ui/category-tile";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { useProfessionals } from "@/store/professionals";
import { useServiceCategories } from "@/store/service-categories";
import { router, type Href } from "expo-router";
import { useEffect } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SIDE = 24;
const GAP = 12;
const COLUMNS = 3;

export default function Categories() {
  const text = useTranslation().t.customer;
  const { categories, failed, fetch } = useServiceCategories();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - SIDE * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  const open = (serviceCategoryId: string) => {
    const { setQuery, setFilters } = useProfessionals.getState();
    setQuery("");
    setFilters({ availableOnly: false, serviceCategoryId });
    router.push("/professionals" as Href);
  };

  const body = () => {
    if (!categories) {
      if (failed) return <StateCard message={text.failed} action={text.retry} onPress={fetch} />;
      return (
        <View className="flex-row flex-wrap" style={{ gap: GAP }}>
          {Array.from({ length: 9 }, (_, i) => (
            <View key={i} style={{ width: cardWidth }}>
              <Skeleton className="h-[104px] w-full rounded-2xl" />
            </View>
          ))}
        </View>
      );
    }
    if (categories.length === 0) return <StateCard message={text.noServices} />;
    return (
      <View className="flex-row flex-wrap" style={{ gap: GAP }}>
        {categories.map((c) => (
          <CategoryTile key={c.id} category={c} width={cardWidth} card onPress={() => open(c.id)} />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={text.services} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: SIDE, paddingVertical: 16 }}>
        {body()}
      </ScrollView>
    </SafeAreaView>
  );
}
