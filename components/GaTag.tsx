import Script from "next/script";

const MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/;

/** 本番で、GA4 の測定 ID の形をしているときだけ ID を返す。補正はせず、それ以外はタグを出さない */
export function readMeasurementId(vercelEnv: string | undefined, value: string | undefined): string | null {
  return vercelEnv === "production" && value !== undefined && MEASUREMENT_ID.test(value) ? value : null;
}

/**
 * GA4 のタグ。URL はクエリとフラグメントを除いて送る（Issue #91）。
 * - `set` を `js` より前に積む。gtag.js は読み込み時に自動で初回の page_view を送り、
 *   `config` や `js` の後の `set` の値が効かない（2026-12-04、実物の gtag.js を通信を遮断して確認）
 * - サイト内のリンクは <a> にして、ページを読み込み直す。next/link の画面遷移（pushState）だと、
 *   GA4 の拡張計測が `set` の値を使わず、クエリ付きの URL で page_view を送るため
 */
export function GaTag({ measurementId }: { measurementId: string }) {
  const id = JSON.stringify(measurementId);
  const bootstrap = [
    "(function(){",
    "window.dataLayer=window.dataLayer||[];",
    "window.gtag=function(){window.dataLayer.push(arguments);};",
    'function stripUrl(v){try{var u=new URL(v);return u.origin+u.pathname;}catch(e){return "";}}',
    "var page={page_location:stripUrl(location.href),page_referrer:stripUrl(document.referrer)};",
    "window.gtag('set',page);",
    "window.gtag('js',new Date());",
    `window.gtag('config',${id},page);`,
    "})();",
  ].join("");
  return (
    <>
      <script id="ga4-bootstrap" dangerouslySetInnerHTML={{ __html: bootstrap }} />
      <Script
        id="ga4-gtag"
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
        strategy="afterInteractive"
      />
    </>
  );
}
