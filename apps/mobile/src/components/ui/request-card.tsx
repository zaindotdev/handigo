// src/components/ui/request-card.tsx
import { useTranslation } from "@/store/language";
import type { ServiceRequest } from "@/store/service-requests";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";

/** Asks Cloudinary for a resized copy. Other URLs pass through unchanged. */
const resized = (url: string, options: string) =>
  url.includes("res.cloudinary.com") ? url.replace("/upload/", `/upload/${options}/`) : url;

type Props = { request: ServiceRequest & { imageUrls?: string[] } };

export function RequestCard({ request }: Props) {
  const text = useTranslation().t.customer;
  const [preview, setPreview] = useState<string | null>(null);
  const images = request.imageUrls ?? [];

  return (
    <View className="rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-start justify-between gap-3">
        <Text numberOfLines={1} className="flex-1 font-body-semibold text-base text-foreground">
          {request.title}
        </Text>
        <View className="rounded-full bg-primary-soft px-3 py-1">
          <Text className="font-body-semibold text-xs text-foreground">{text[request.status]}</Text>
        </View>
      </View>
      <Text className="mt-1 font-body text-sm text-muted">
        {request.serviceCategory.name} · {new Date(request.requestedAt).toLocaleDateString()}
      </Text>

      {images.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-3"
          contentContainerStyle={{ gap: 8 }}
        >
          {images.map((url, i) => (
            <Pressable
              key={url}
              onPress={() => setPreview(url)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${request.title} ${i + 1}`}
            >
              <Image
                source={{ uri: resized(url, "c_fill,w_240,h_240,q_auto,f_auto") }}
                style={{ width: 80, height: 80, borderRadius: 12, backgroundColor: "#e8e1da" }}
              />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View className="mt-3 flex-row items-center justify-between">
        <Text className="font-display text-lg text-foreground">
          {text.rs} {Number(request.budget).toLocaleString()}
        </Text>
        {request.status === "PENDING" && (
          <Text className="font-body-semibold text-sm text-secondary">
            {request.bids?.length ?? 0} {text.bids}
          </Text>
        )}
      </View>

      <Modal
        visible={!!preview}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPreview(null)}
      >
        <Pressable
          onPress={() => setPreview(null)}
          accessibilityLabel="Close image"
          style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.92)" }}
        >
          {preview && (
            <Image
              source={{ uri: resized(preview, "c_limit,w_1200,q_auto,f_auto") }}
              resizeMode="contain"
              style={{ width: "100%", height: "80%" }}
            />
          )}
          <Ionicons
            name="close"
            size={30}
            color="#fff"
            style={{ position: "absolute", top: 56, right: 20 }}
          />
        </Pressable>
      </Modal>
    </View>
  );
}
