import { router, useLocalSearchParams } from "expo-router";
import { Screen } from "../../../components/Screen";

export default function ChatDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Screen title="Chat" body={`Conversation: ${id}`} actions={[{ label: "Back to messages", onPress: () => router.navigate("/(customer)/messages") }]} />;
}
