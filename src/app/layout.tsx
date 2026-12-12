import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

/* English text uses Inter / Fraunces; Hindi characters fall through to the
   Noto Devanagari faces, which only download when Hindi is on screen. */
// latin-ext includes ₹: without it the browser downloads the whole Hindi font just to draw ₹
const sans = Inter({ variable: "--font-latin", subsets: ["latin", "latin-ext"], display: "swap" });
const display = Fraunces({ variable: "--font-latin-display", subsets: ["latin", "latin-ext"], display: "swap", axes: ["opsz"] });
const body = Noto_Sans_Devanagari({ variable: "--font-body", subsets: ["devanagari"], display: "swap", preload: false });
const serif = Noto_Serif_Devanagari({ variable: "--font-serif", subsets: ["devanagari"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: {
    default: "Shree Ganesham Jewellers · Stock & Billing",
    template: "%s · Shree Ganesham Jewellers",
  },
  description: "Silver jewellery stock, billing, barcodes and reports",
  applicationName: "Ganesham Stock",
  appleWebApp: { capable: true, title: "Ganesham", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#10102a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${body.variable} ${serif.variable} h-full`}>
      <body className="min-h-full">
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            className: "font-sans",
            style: {
              borderRadius: "14px",
              border: "1px solid var(--color-line)",
              boxShadow: "var(--shadow-lift)",
            },
          }}
        />
      </body>
    </html>
  );
}
