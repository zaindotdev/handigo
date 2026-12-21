import { LinkButton } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BackToTop } from "./back-to-top";
import { FooterWordmark } from "./footer-wordmark";

const COLUMNS = [
  {
    heading: "Customers",
    links: [
      { label: "Find a professional", href: "/c/professionals" },
      { label: "Create an account", href: "/register" },
      { label: "Customer login", href: "/login" },
      { label: "How it works", href: "/#how-it-works" },
    ],
  },
  {
    heading: "Professionals",
    links: [
      { label: "Become a Handigo Pro", href: "/register" },
      { label: "Professional login", href: "/login" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Safety", href: "/safety" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About Handigo", href: "/about" },
      { label: "Blog", href: "/blog" },
      { label: "Contact", href: "/contact" },
      { label: "Help center", href: "/help" },
      { label: "Business details", href: "/business-details" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Refund policy", href: "/refund-policy" },
      { label: "Cookie policy", href: "/cookie-policy" },
      { label: "Third-party services", href: "/privacy/third-parties" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="w-full overflow-hidden bg-brand-paper pt-16 text-brand-ink sm:pt-24">
      <div className="px-3 sm:px-4">
        <div className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
          {/* Brand block */}
          <div className="flex flex-col items-start justify-between gap-8">
            <p className="max-w-sm text-pretty font-heading text-3xl font-semibold leading-tight tracking-[-.035em] sm:text-4xl">
              Home services, made simple.
            </p>
            <LinkButton href="/register" size="lg">
              Get started <ArrowUpRight aria-hidden="true" />
            </LinkButton>
          </div>

          {/* Link columns */}
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4"
          >
            {COLUMNS.map((col) => (
              <div key={col.heading}>
                <h2 className="border-b border-brand-ink/15 pb-3 text-xs font-bold uppercase tracking-[.16em] text-primary">
                  {col.heading}
                </h2>
                <ul className="mt-3">
                  {col.links.map((link) => (
                    <li key={`${col.heading}-${link.label}`}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-11 items-center rounded-sm font-heading text-base font-medium text-brand-ink/75 transition-colors duration-150 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0 lg:py-1.5"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col gap-4 border-t border-brand-ink/15 pt-5 text-sm text-brand-ink/60 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 Handigo. All rights reserved.</span>
          <BackToTop />
        </div>
      </div>

      <FooterWordmark />
    </footer>
  );
}