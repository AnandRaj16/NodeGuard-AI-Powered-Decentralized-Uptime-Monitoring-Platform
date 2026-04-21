import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import {
  ClerkProvider
} from '@clerk/nextjs'
import { Appbar } from "../components/Appbar";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "UptimeGuard — Decentralized uptime monitoring",
    template: "%s · UptimeGuard",
  },
  description:
    "Monitor your services with confidence. Get instant alerts when your services go down.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <ClerkProvider>
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
          <ThemeProvider defaultTheme="system" enableSystem attribute="class">
            <div className="min-h-screen bg-[#FAFAF9] text-zinc-900 dark:bg-[#0A0A0B] dark:text-zinc-100">
              <Appbar />
              {children}
            </div>
            <Toaster
              position="bottom-right"
              toastOptions={{
                classNames: {
                  toast:
                    "!rounded-xl !border !border-zinc-200 !bg-white !text-zinc-900 !shadow-[0_8px_30px_-12px_rgba(0,0,0,0.15)] dark:!border-zinc-800 dark:!bg-[#17171C] dark:!text-zinc-100",
                  description: "!text-zinc-500 dark:!text-zinc-400",
                  success: "!text-emerald-600 dark:!text-emerald-400",
                  error: "!text-rose-600 dark:!text-rose-400",
                },
              }}
            />
          </ThemeProvider>
        </body>
      </ClerkProvider>
    </html>
  );
}
