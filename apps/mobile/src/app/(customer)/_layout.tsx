import { useTranslation } from "@/store/language";
import { NativeTabs } from "expo-router/native-tabs";

export default function Layout() {
  const { t } = useTranslation();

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
      </NativeTabs.Trigger>

      {/* role="search" is what makes iOS draw this as a separate circle beside the bar */}
      <NativeTabs.Trigger name="post-job" role="search">
        <NativeTabs.Trigger.Icon sf="plus" md="add" />
        <NativeTabs.Trigger.Label>{t.tabs.post}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
