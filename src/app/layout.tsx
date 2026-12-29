import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { AppShell } from "@/components/AppShell";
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
    "Gate and bus security, crèche care logs, fee tracking, and WhatsApp parent alerts for Nigerian private schools.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} ${poppins.className} h-full antialiased`}>
      <body className={`${poppins.className} min-h-full`}>
        <DataProvider>
          <AppShell>{children}</AppShell>
        </DataProvider>
      </body>
    </html>
  );
}
