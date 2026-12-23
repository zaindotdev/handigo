import { CategoryTile } from "@/components/ui/category-tile";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { useProfessionals } from "@/store/professionals";
import { useServiceCategories } from "@/store/service-categories";
import { router, type Href } from "expo-router";
import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Categories() {
  const text = useTranslation().t.customer;
  const { categories, failed, fetch } = useServiceCategories();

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
        <View className="flex-row flex-wrap justify-between gap-y-5">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-20 rounded-2xl" />
          ))}
        </View>
      );
    }
    if (categories.length === 0) return <StateCard message={text.noServices} />;
    return (
      <View className="flex-row flex-wrap gap-y-6">
        {categories.map((c) => (
          <CategoryTile key={c.id} category={c} width="33.33%" onPress={() => open(c.id)} />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={text.services} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 16 }}>
        {body()}
      </ScrollView>
    </SafeAreaView>
  );
}
