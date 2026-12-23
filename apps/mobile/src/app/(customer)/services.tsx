import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Notice } from "@/components/ui/cards";
import { ScreenHeader } from "@/components/ui/screen-header";
import { ServiceTile } from "@/components/ui/service-tile";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/store/language";
import { useCategories } from "@/store/categories";

export default function Services() {
  const { t } = useTranslation();
  const text = t.home;
  const { items, failed, fetch } = useCategories();
  useEffect(() => void fetch(), [fetch]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={text.services} />
      {items?.length ? (
        <ScrollView
          contentContainerStyle={{
            flexDirection: "row",
            flexWrap: "wrap",
            rowGap: 20,
            padding: 16,
          }}
        >
          {items.map((c) => (
            <ServiceTile key={c.id} category={c} width="25%" />
          ))}
        </ScrollView>
      ) : items ? (
        <Notice message={text.empty} />
      ) : failed ? (
        <Notice message={text.failed} onRetry={fetch} />
      ) : (
        <View className="px-6">
          <Skeleton className="h-24 w-full rounded-2xl" />
        </View>
      )}
    </SafeAreaView>
  );
}
