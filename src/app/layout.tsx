import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { PwaInstaller } from "@/components/PwaInstaller";
import { SplashGate } from "@/components/SplashGate";
import { SplashScreen } from "@/components/SplashScreen";
import { AuthProvider } from "@/lib/auth-context";
import { DataProvider } from "@/lib/data-context";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "ParentEase · School Safety & Care",
  description:
    "Role-based school custody tracking, crèche care digests, pickup QR passes, and WhatsApp parent alerts.",
  applicationName: "ParentEase",
  appleWebApp: {
    capable: true,
    title: "ParentEase",
    statusBarStyle: "black-translucent",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#3B0764",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} ${poppins.className} h-full antialiased`}>
      <body className={`${poppins.className} min-h-full`}>
        <AuthProvider>
          <DataProvider>
            <PwaInstaller />
            <Suspense fallback={<SplashScreen />}>
              <SplashGate>
                <AppShell>{children}</AppShell>
              </SplashGate>
            </Suspense>
          </DataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
