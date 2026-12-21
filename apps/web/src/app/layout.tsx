import type { Metadata } from "next";
import { heading, body, urdu, mono, display } from "@/lib/fonts";
import "./globals.css";
import { cn } from "@/lib/utils";
import { AppProviders } from "@/components/providers/app-providers";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: {
    default: "Handigo | Find the best local services",
    template: "%s | Handigo",
  },
  description:
    "Handigo is a platform that connects you with the best local services in your area. Whether you need a plumber, electrician, or any other service, Handigo helps you find trusted professionals quickly and easily.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      id="top"
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        heading.variable,
        body.variable,
        urdu.variable,
        mono.variable,
        display.variable,
      )}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var theme=localStorage.getItem('handigo-theme');if(theme==='light'||theme==='dark')document.documentElement.dataset.theme=theme}catch{}",
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <AppProviders>{children}</AppProviders>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
