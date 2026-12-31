import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: BRAND.name,
  description:
    "OpenLights Cloud is a professional smart lighting panel for Govee, LIFX, and Bluetooth lights, with rooms, groups, schedules, and a Groq lighting assistant.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0c10",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${outfit.variable} h-full antialiased`}>
      <body className="flex h-full flex-col bg-[var(--bg)] text-[var(--fg)]">
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: "#16181d",
              colorBackground: "#f4f5f7",
              borderRadius: "16px",
            },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
