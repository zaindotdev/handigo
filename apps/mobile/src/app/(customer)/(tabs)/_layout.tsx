import { useTranslation } from "@/store/language";
import { useMessages } from "@/store/messages";
import { Ionicons } from "@expo/vector-icons";
import { Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { NativeTabs } from "expo-router/native-tabs";
import { useEffect, useState } from "react";
import { AppState, Keyboard, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// iOS uses the native bar. Android gets a custom one that copies its shape.

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, { default: IconName; selected: IconName }> = {
  home: { default: "home-outline", selected: "home" },
  bookings: { default: "calendar-outline", selected: "calendar" },
  messages: { default: "chatbubble-outline", selected: "chatbubble" },
};

const SHADOW = { boxShadow: "0px 6px 20px rgba(20, 17, 15, 0.12)" };

/** Unread messages across all chats, or undefined when there are none. */
function useUnreadBadge() {
  const count = useMessages((s) => s.unreadTotal);
  if (!count) return undefined;
  return count > 99 ? "99+" : String(count);
}

function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const { isRTL } = useTranslation();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const badge = useUnreadBadge();

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  const tabs = state.routes.map((route, index) => ({
    route,
    focused: state.index === index,
    label: descriptors[route.key]?.options.title ?? route.name,
  }));

  const press = (key: string, focused: boolean) => {
    const event = emitter.emit({ type: "tabPress", target: key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(key);
  };

  const post = tabs.find((tab) => tab.route.name === "post-job");
  const direction = isRTL ? "flex-row-reverse" : "flex-row";

  return (
    <View
      className={`${direction} items-center gap-3 bg-background px-5 pt-2`}
      style={{ paddingBottom: Math.max(bottom, 12) }}
    >
      <View style={SHADOW} className={`${direction} flex-1 rounded-full bg-surface p-1.5`}>
        {tabs
          .filter((tab) => tab.route.name !== "post-job")
          .map(({ route, focused, label }) => {
            const icon = ICONS[route.name];
            const color = focused ? "#ff6b00" : "#14110f";
            return (
              <Pressable
                key={route.key}
                onPress={() => press(route.key, focused)}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={
                  route.name === "messages" && badge ? `${label}, ${badge}` : label
                }
                className={`flex-1 items-center rounded-full py-2 ${focused ? "bg-primary-soft" : ""}`}
              >
                <View>
                  {icon && (
                    <Ionicons
                      name={focused ? icon.selected : icon.default}
                      size={22}
                      color={color}
                    />
                  )}
                  {route.name === "messages" && badge && (
                    <View className="absolute -right-3 -top-1 min-w-[18px] items-center rounded-full bg-danger px-1">
                      <Text className="font-body-semibold text-[10px] text-white">{badge}</Text>
                    </View>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 font-body-semibold text-xs"
                  style={{ color }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
      </View>

      {post && (
        <Pressable
          onPress={() => press(post.route.key, post.focused)}
          accessibilityRole="tab"
          accessibilityState={{ selected: post.focused }}
          accessibilityLabel={post.label}
          style={SHADOW}
          className={`h-16 w-16 items-center justify-center rounded-full active:opacity-80 ${
            post.focused ? "bg-primary-soft" : "bg-surface"
          }`}
        >
          <Ionicons name="add" size={30} color={post.focused ? "#ff6b00" : "#14110f"} />
        </Pressable>
      )}
    </View>
  );
}

function IosTabs() {
  const { t } = useTranslation();
  const badge = useUnreadBadge();

  return (
    <NativeTabs tintColor="#ff6b00">
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
        <NativeTabs.Trigger.Label>{t.tabs.home}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="bookings">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>{t.tabs.bookings}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="messages">
        <NativeTabs.Trigger.Icon sf={{ default: "message", selected: "message.fill" }} md="chat" />
        <NativeTabs.Trigger.Label>{t.tabs.messages}</NativeTabs.Trigger.Label>
        {badge ? <NativeTabs.Trigger.Badge>{badge}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      {/* role="search" is what makes iOS draw this as a separate circle beside the bar */}
      <NativeTabs.Trigger name="post-job" role="search">
        <NativeTabs.Trigger.Icon sf="plus" md="add" />
        <NativeTabs.Trigger.Label>{t.tabs.post}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function AndroidTabs() {
  const { t } = useTranslation();

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" options={{ title: t.tabs.home }} />
      <Tabs.Screen name="bookings" options={{ title: t.tabs.bookings }} />
      <Tabs.Screen name="messages" options={{ title: t.tabs.messages }} />
      <Tabs.Screen name="post-job" options={{ title: t.tabs.post }} />
    </Tabs>
  );
}

export default function Layout() {
  // The realtime socket updates the count at once. This covers it being down.
  useEffect(() => {
    const refresh = () => {
      if (AppState.currentState === "active") void useMessages.getState().fetchUnread();
    };
    refresh();
    const timer = setInterval(refresh, 15_000);
    const subscription = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return Platform.OS === "ios" ? <IosTabs /> : <AndroidTabs />;
}
