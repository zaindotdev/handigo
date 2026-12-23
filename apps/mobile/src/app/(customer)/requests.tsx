import { useEffect } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Notice, RequestCard } from "@/components/ui/cards";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/store/language";
import { useServiceRequests } from "@/store/service-requests";

export default function Requests() {
  const { t } = useTranslation();
  const text = t.home;
  const { items, loading, failed, fetch, fetchMore } = useServiceRequests();
  useEffect(() => void fetch(), [fetch]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }}>
      <ScreenHeader title={text.requests} />
      <FlatList
        data={items ?? []}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <RequestCard request={item} />}
        refreshControl={
          <RefreshControl refreshing={loading && !!items} onRefresh={fetch} tintColor="#ff6b00" />
        }
        onEndReached={() => {
          if (!failed) void fetchMore();
        }}
        ListEmptyComponent={
          failed ? undefined : items ? (
            <Notice message={text.empty} />
          ) : (
            <View className="px-6">
              <Skeleton className="h-20 w-full rounded-2xl" />
            </View>
          )
        }
        ListFooterComponent={
          failed ? (
            <Notice message={text.failed} onRetry={items?.length ? fetchMore : fetch} />
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}
