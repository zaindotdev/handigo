import { Ionicons } from "@expo/vector-icons";

type Props = {
  /** null while the message is still being sent */
  message: { deliveredAt: string | null; readAt: string | null } | null;
};

export function MessageTicks({ message }: Props) {
  const [name, color, label] = !message
    ? (["time-outline", "#6b625c", "Sending"] as const)
    : message.readAt
      ? (["checkmark-done", "#1e8fe0", "Read"] as const)
      : message.deliveredAt
        ? (["checkmark-done", "#6b625c", "Delivered"] as const)
        : (["checkmark", "#6b625c", "Sent"] as const);

  return <Ionicons name={name} size={16} color={color} accessibilityLabel={label} />;
}
