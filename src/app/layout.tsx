import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/AuthContext";
import { CatalogProvider } from "@/lib/CatalogContext";
import AuthGate from "@/components/AuthGate";
import { IS_DEMO } from "@/lib/demo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gym Log",
  description: "Registrá tus series de gimnasio, rápido.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#020617",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        {IS_DEMO && (
          <div className="border-b border-slate-800 bg-slate-900 px-4 py-2 text-center text-xs text-slate-400">
            Demo con datos de ejemplo · podés probar todo, se reinicia cada noche
          </div>
        )}
        <AuthProvider demo={IS_DEMO}>
          <CatalogProvider>
            <AuthGate>{children}</AuthGate>
          </CatalogProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
