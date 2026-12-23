import { Tabs } from "expo-router";

export default function Layout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: "#042f2e", borderTopWidth: 0 },
        tabBarActiveTintColor: "#f59e0b",
        tabBarInactiveTintColor: "#5eead4",
        tabBarIconStyle: { display: "none" },
      }}
    >
      <Tabs.Screen name="jobs" options={{ title: "Jobs" }} />
      <Tabs.Screen name="earnings" options={{ title: "Earnings" }} />
      <Tabs.Screen name="messages" options={{ title: "Messages" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      <Tabs.Screen name="chat/[id]" options={{ href: null, tabBarStyle: { display: "none" } }} />
    </Tabs>
  );
}
