// サイト共通の文言とリンク先（ヘッダー・フッター・相談への誘導）。文言は docs/design/canvas の Header・Footer・CtaBand のとおり（Issue #119）
// サービス詳細の URL は #120 のサービス ID（ai／it／web／security／advisor／team）を使う。ページ本体は #125〜#129 で作る

export const COMPANY_NAME = "株式会社セレソン";
export const COPYRIGHT = "© 2026 Selecao Inc.";

/** ヘッダーで現在地を示すページ。none はどれにも下線を付けない */
export type Section = "services" | "faq" | "company" | "news" | "none";

export const MAIN_NAV = [
  { section: "services", label: "サービス", href: "/services" },
  { section: "faq", label: "よくある質問", href: "/faq" },
  { section: "company", label: "会社概要", href: "/company" },
  { section: "news", label: "お知らせ", href: "/news" },
] as const satisfies readonly { section: Exclude<Section, "none">; label: string; href: string }[];

export const SERVICE_LINKS = [
  { label: "AI導入・業務自動化・効率化", href: "/services/ai" },
  { label: "社内システム対応", href: "/services/it" },
  { label: "システム・Web開発", href: "/services/web" },
  { label: "セキュリティ顧問・相談", href: "/services/security" },
  { label: "IT顧問・相談", href: "/services/advisor" },
  { label: "開発チームへの参画", href: "/services/team" },
] as const;

export const CONTACT_LINK = { label: "お問い合わせ", href: "/contact" } as const;
export const PRIVACY_LINK = { label: "プライバシーポリシー", href: "/privacy" } as const;

export const HEADER = {
  servicesIndex: "サービス一覧",
  mainMenu: "メインメニュー",
  drawerMenu: "スマホ用メニュー",
  open: "メニューを開く",
  close: "メニューを閉じる",
} as const;

export const FOOTER = {
  services: "サービス",
  company: "会社",
  contact: "お問い合わせ",
  companyLinks: [
    { label: "会社概要", href: "/company" },
    { label: "お知らせ", href: "/news" },
    { label: "よくある質問", href: "/faq" },
  ],
} as const;

export const CTA = {
  title: "ご相談はお気軽にどうぞ",
  lead: "ご相談・お見積りは無料です。内容が固まっていない段階でも構いません。",
  button: "お問い合わせへ",
} as const;

export const BREADCRUMB = { label: "パンくずリスト", top: "トップ" } as const;
export const SCROLLER = { prev: "前へ", next: "次へ" } as const;
