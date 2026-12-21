import type { Metadata } from "next";
import { BlogView } from "./blog-view";

export const metadata: Metadata = {
  title: "Home Service Guides",
  description:
    "Practical guides for hiring, completing, and maintaining home-service work.",
};

export default function BlogPage() {
  return <BlogView />;
}