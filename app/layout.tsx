import type { Metadata } from "next";
import { Noto_Sans_JP, Space_Grotesk } from "next/font/google";
import { Footer } from "@/components/ui/Footer";
import { Header } from "@/components/ui/Header";
import "./globals.css";

// 本文・見出し
const notoSansJp = Noto_Sans_JP({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-noto-sans-jp",
});

// 英字のラベル（font-en）
const spaceGrotesk = Space_Grotesk({
  weight: ["500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-space-grotesk",
});

export const metadata: Metadata = {
  title: "株式会社セレソン",
  description: "株式会社セレソンのコーポレートサイト",
  // ひらがな「せ」（docs/design/canvas/Favicon.dc.html）
  icons: {
    icon: { url: "/favicon.svg", type: "image/svg+xml" },
    apple: { url: "/favicon-180.png", sizes: "180x180", type: "image/png" },
  },
};

// 全ページ共通のヘッダー・フッター（Issue #119）。各ページは <main> から書く
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${notoSansJp.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-dvh antialiased">
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
