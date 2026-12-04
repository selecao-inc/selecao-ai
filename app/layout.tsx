import type { Metadata } from "next";
import { Noto_Sans_JP } from "next/font/google";
import { GaTag, readMeasurementId } from "../components/GaTag";
import "./globals.css";

const notoSansJp = Noto_Sans_JP({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-noto-sans-jp",
});

export const metadata: Metadata = {
  title: "株式会社セレソン",
  description: "株式会社セレソンのコーポレートサイト",
};

// 静的生成なので、値はビルド時に決まる
const measurementId = readMeasurementId(process.env.VERCEL_ENV, process.env.GA4_MEASUREMENT_ID);

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={notoSansJp.variable}>
      <body className="min-h-dvh bg-ground font-sans text-[15px] leading-[1.8] text-ink antialiased">
        {measurementId ? <GaTag measurementId={measurementId} /> : null}
        {children}
      </body>
    </html>
  );
}
