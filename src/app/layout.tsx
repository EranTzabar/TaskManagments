import type { Metadata } from "next";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/Toast";
import "@fontsource-variable/rubik";
import "./globals.css";

export const metadata: Metadata = {
  title: "לוח מעקב משימות",
  description: "לוח מעקב אינטראקטיבי לשיפורים ותיקונים",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
