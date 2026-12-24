import type { Attachment } from "@/store/messages";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";

const sizeLabel = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export function MessageAttachments({ items }: { items: Attachment[] }) {
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <View className="gap-2">
      {items.map((file) =>
        file.mimeType.startsWith("image/") ? (
          <Pressable
            key={file.id}
            onPress={() => setPreview(file.url)}
            accessibilityRole="imagebutton"
            accessibilityLabel={file.name}
          >
            <Image
              source={{ uri: file.url }}
              style={{ width: 220, height: 220, borderRadius: 12, backgroundColor: "#e8e1da" }}
              contentFit="cover"
              transition={150}
            />
          </Pressable>
        ) : (
          <Pressable
            key={file.id}
            onPress={() => void WebBrowser.openBrowserAsync(file.url)}
            accessibilityRole="button"
            className="w-56 flex-row items-center gap-3 rounded-xl border border-border bg-surface p-3 active:opacity-70"
          >
            <Ionicons name="document-text-outline" size={26} color="#ff6b00" />
            <View className="flex-1">
              <Text numberOfLines={2} className="font-body-semibold text-sm text-foreground">
                {file.name}
              </Text>
              <Text className="font-body text-xs text-muted">{sizeLabel(file.size)}</Text>
            </View>
          </Pressable>
        ),
      )}

      <Modal
        visible={!!preview}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPreview(null)}
      >
        <Pressable
          onPress={() => setPreview(null)}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ flex: 1, backgroundColor: "#000" }}
        >
          {preview && <Image source={{ uri: preview }} style={{ flex: 1 }} contentFit="contain" />}
          <View style={{ position: "absolute", top: 56, right: 20 }}>
            <Ionicons name="close" size={28} color="#fff" />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
