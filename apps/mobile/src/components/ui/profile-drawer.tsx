// src/components/profile-drawer.tsx
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "./avatar";

export type DrawerLink = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  path: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onLogout: () => void;
  logoutLabel: string;
  name: string;
  detail: string;
  avatarUrl?: string | null;
  links: DrawerLink[];
};

export function ProfileDrawer(props: Props) {
  const { visible, onClose, onLogout, logoutLabel, name, detail, avatarUrl, links } = props;
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width * 0.8, 340);
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(0));

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: 250,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, mounted, progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [width, 0] });

  const open = (path: string) => {
    onClose();
    router.push(path as Href);
  };

  return (
    <Modal visible={mounted} transparent statusBarTranslucent onRequestClose={onClose}>
      <Animated.View
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, opacity: progress }}
      >
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close menu"
          style={{ flex: 1, backgroundColor: "rgba(20,17,15,0.45)" }}
        />
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          right: 0,
          width,
          transform: [{ translateX }],
        }}
      >
        <View
          className="flex-1 bg-background px-6"
          style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }}
        >
          <Avatar uri={avatarUrl} name={name} size={64} />
          <Text className="mt-4 font-display text-2xl text-foreground">{name}</Text>
          <Text className="mt-1 font-body text-sm text-muted">{detail}</Text>

          <View className="mt-8 gap-1">
            {links.map((link) => (
              <Pressable
                key={link.path}
                onPress={() => open(link.path)}
                accessibilityRole="button"
                className="flex-row items-center gap-4 rounded-2xl px-2 py-4 active:bg-primary-soft"
              >
                <Ionicons name={link.icon} size={22} color="#14110f" />
                <Text className="font-body-semibold text-base text-foreground">{link.label}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={onLogout}
            accessibilityRole="button"
            className="mt-auto flex-row items-center gap-4 px-2 py-4"
          >
            <Ionicons name="log-out-outline" size={22} color="#dc2626" />
            <Text className="font-body-semibold text-base text-danger">{logoutLabel}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}
