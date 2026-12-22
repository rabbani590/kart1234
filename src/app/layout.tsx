import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Telugu } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { StoreBanner } from "@/components/store/StoreStatus";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { NewCartDialog } from "@/components/cart/NewCartDialog";
import { MobileCartBar } from "@/components/cart/MobileCartBar";
import { BottomNav } from "@/components/layout/BottomNav";
import { CartHydrator } from "@/components/cart/CartHydrator";
import { LocationPicker } from "@/components/location/LocationPicker";
import { LangHydrator } from "@/components/i18n/LangHydrator";
import { SITE_URL } from "@/lib/site";
import { CallStore } from "@/components/easy/CallStore";
import { LiteHydrator } from "@/components/easy/LiteMode";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const telugu = Noto_Sans_Telugu({ variable: "--font-telugu", subsets: ["telugu"] });

export const metadata: Metadata = {
  title: { default: "Pakkinti Basket · Groceries delivered in 10 minutes", template: "%s · Pakkinti Basket" },
  description: "Fresh fruits, vegetables, dairy and daily essentials delivered to your door in minutes.",
  applicationName: "Pakkinti Basket",
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "./" }, // the site also answers on its Vercel address: search engines should list this one
  keywords: ["grocery delivery", "10 minute delivery", "Vuyyuru", "online groceries", "Pakkinti Basket"],
  openGraph: {
    type: "website",
    siteName: "Pakkinti Basket",
    title: "Pakkinti Basket · Groceries delivered in 10 minutes",
    description: "Fresh fruits, vegetables, dairy and daily essentials delivered in minutes in Vuyyuru.",
    locale: "en_IN",
  },
  appleWebApp: { capable: true, title: "Pakkinti Basket", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0E9F4F",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${telugu.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Header />
        <StoreBanner />
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4">{children}</main>
        <Footer />
        <MobileCartBar />
        <BottomNav />
        <CartDrawer />
        <NewCartDialog />
        <CartHydrator />
        <LocationPicker />
        <LangHydrator />
        <CallStore />
        <LiteHydrator />
      </body>
    </html>
  );
}
