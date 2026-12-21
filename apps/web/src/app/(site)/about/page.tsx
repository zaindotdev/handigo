import type { Metadata } from "next";
import { AboutView } from "./about-view";

export const metadata: Metadata = {
  title: "About",
  description:
    "How Handigo helps customers and local technicians work together with clarity.",
};

export default function AboutPage() {
  return <AboutView />;
}