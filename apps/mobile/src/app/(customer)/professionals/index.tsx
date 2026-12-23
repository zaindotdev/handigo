import { FilterSheet } from "@/components/ui/filter-sheet";
import { ProfessionalCard } from "@/components/ui/professional-card";
import { ScreenHeader } from "@/components/ui/screen-header";
import { SearchBox } from "@/components/ui/search-box";
import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { useTranslation } from "@/store/language";
import { matchProfessionals, useProfessionals } from "@/store/professionals";
import { useServiceCategories } from "@/store/service-categories";
import { useCallback, useEffect, useState } from "react";
import { FlatList, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";  

export default function Professionals() {
  const text = useTranslation().t.customer;
  const { results, query, filters, loading, failed, setFilters, search } = useProfessionals();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);

  useEffect(() => {
    void useProfessionals.getState().search();
    void useServiceCategories.getState().fetch();
  }, []);

  const visible = results ? matchProfessionals(results, query) : [];

  const emptyState = () => {
    if (failed) return <StateCard message={text.failed} action={text.retry} onPress={search} />;
    if (!results || loading) {
      return (
        <View className="gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </View>
      );
    }
    return <StateCard message={text.noPros} />;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={text.professionals} />
      <View className="px-6 pb-3">
        <SearchBox onFilters={() => setFiltersOpen(true)} />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(pro) => pro.id}
        renderItem={({ item }) => <ProfessionalCard pro={item} />}
        ListEmptyComponent={emptyState()}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshing={loading && !!results}
        onRefresh={search}
      />

      <FilterSheet
        visible={filtersOpen}
        filters={filters}
        onClose={closeFilters}
        onApply={(next) => {
          setFiltersOpen(false);
          setFilters(next);
        }}
      />
    </SafeAreaView>
  );
}
