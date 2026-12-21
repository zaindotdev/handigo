import type { Metadata } from "next";
import { ContactView } from "./contact-view";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Handigo support for account, safety, job, or dispute help.",
};

export default function ContactPage() {
  return <ContactView />;
}