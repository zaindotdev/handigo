import { Screen } from "../../components/Screen";

export default function Messages() {
  return <Screen title="Messages" body="Your conversations will show here." actions={[{ label: "Open sample chat", href: "/(customer)/chat/demo" }]} />;
}
