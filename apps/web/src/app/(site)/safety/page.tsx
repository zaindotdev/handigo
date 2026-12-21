import type { Metadata } from "next";
import { SafetyView } from "./safety-view";

export const metadata: Metadata = {
  title: "Safety",
  description: "Practical guidance for safer home-service jobs.",
};

export default function SafetyPage() {
  return <SafetyView />;
}
