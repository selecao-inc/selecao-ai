import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        // 静的生成・ISR を保つため nonce は使わず、Next.js のインラインスクリプトを許す。
        // BotID も自サイト経由で配信する（Issue #122 の2026-12-25大野決定）。
        { key: "Content-Security-Policy", value: "script-src 'self' 'unsafe-inline'; frame-ancestors 'self'" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        // 拡張子を変えず、*.module.css を CSS Modules として処理する（Issue #205）。
      },
    },
  },
};

export default nextConfig;
