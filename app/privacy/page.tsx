import { PageHeader } from "@/components/ui/PageHeader";

// 原稿は Privacy.dc.html の控え。2026-12-25 の大野決定により先行公開し、専門家確認は #129 公開前に行う。
export default function PrivacyPage() {
  return <main>
    <PageHeader crumbs={[{ label: "プライバシーポリシー" }]} label="PRIVACY POLICY" title="プライバシーポリシー" lead="個人情報の取り扱いについて定めています。" />
    <div className="mx-auto flex max-w-[880px] flex-col gap-10 px-gutter pt-hero-y pb-26 sp:pt-2 sp:pb-10 sp:gap-5.5">
      <p className="m-0 text-ink-2">株式会社セレソン（以下「当社」）は、お客様の個人情報を適切に取り扱うため、以下のとおりプライバシーポリシーを定めます。</p>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">1. 取得する情報</h2><p className="m-0 whitespace-pre-line text-ink-2">当社は、次の情報を適正な手段により取得します。{"\n"}・お問い合わせフォームに入力いただいた情報（お名前、メールアドレス、電話番号、会社名、Webサイト、当社を知ったきっかけ、お問い合わせ種別、お問い合わせ内容）{"\n"}・フォーム送信時の日時、IPアドレス、送信元のページや流入元の情報{"\n"}・アクセスログ（閲覧したページ、ブラウザの種類など）{"\n"}・Cookie等により取得される情報</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">2. 利用目的</h2><p className="m-0 whitespace-pre-line text-ink-2">取得した情報は、次の目的の範囲内で利用します。{"\n"}・お問い合わせへの回答およびご連絡{"\n"}・お見積り、ご契約、サービスの提供に関する手続き{"\n"}・当社サービスに関するご案内{"\n"}・不正な送信の防止と、サイトの安全の確保{"\n"}・サイトの利用状況の分析と改善{"\n"}・法令に基づく対応</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">3. Cookie等の利用</h2><p className="m-0 whitespace-pre-line text-ink-2">当サイトは、利用状況の把握、Cookieの同意状態の保存、安全の確保のために、Cookieやブラウザの保存領域を利用します。{"\n"}アクセス解析のためのCookieは、画面下のバナーで同意いただいた場合にのみ動作します。同意しない場合も、サイトは問題なくご覧いただけます。ブラウザの設定でCookieを削除・無効にすることもできます。</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">4. アクセス解析ツール</h2><p className="m-0 whitespace-pre-line text-ink-2">当サイトは、Google LLCが提供するGoogle Analyticsを、Googleタグマネージャーを通じて利用します。Google Analyticsは、Cookie等を使って閲覧したページや操作の統計情報を収集します。お名前やメールアドレスなど、個人を特定できる情報は送信しません。同意いただいた場合にのみ動作します。{"\n"}収集される情報やその扱いは、<a className="underline" href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener">Googleの説明ページ</a>をご覧ください。</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">5. 第三者への提供</h2><p className="m-0 whitespace-pre-line text-ink-2">法令に基づく場合を除き、ご本人の同意なく個人情報を第三者に提供することはありません。</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">6. 外部サービスの利用</h2><p className="m-0 whitespace-pre-line text-ink-2">当社は、サイトの運営とお問い合わせへの対応に必要な範囲で、次の外部サービスを利用します。各サービスでの情報の扱いは、各社の規約に従います。{"\n"}・Vercel（サイトの配信）{"\n"}・Notion（お問い合わせ内容の管理）{"\n"}・Slack（お問い合わせの社内通知）{"\n"}・Google Workspace（メールの送受信）{"\n"}・Vercel BotID（不正な送信の防止）{"\n"}・Google Analytics・Googleタグマネージャー（アクセス解析）</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">7. 安全管理</h2><p className="m-0 whitespace-pre-line text-ink-2">個人情報の漏えい、滅失、き損、不正アクセスを防止するため、必要かつ適切な安全管理措置を講じます。</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">8. 開示・訂正・利用停止等</h2><p className="m-0 whitespace-pre-line text-ink-2">ご本人から個人情報の開示、訂正、利用停止、削除等のご請求があった場合は、ご本人であることを確認したうえで、法令に従い速やかに対応します。</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">9. プライバシーポリシーの変更</h2><p className="m-0 whitespace-pre-line text-ink-2">本ポリシーの内容は、法令の変更等に応じて改定することがあります。改定後の内容は、本ページに掲載した時点から効力を生じます。</p></section>
<section className="flex flex-col gap-2.5 sp:gap-1.5"><h2 className="m-0 text-[21px] leading-normal font-bold">10. お問い合わせ窓口</h2><p className="m-0 whitespace-pre-line text-ink-2">本ポリシーに関するお問い合わせは、<a className="underline" href="/contact">お問い合わせフォーム</a>よりお願いいたします。{"\n"}株式会社セレソン　代表取締役　大野 雄亮</p></section>
      <p className="m-0 text-small text-sub">制定日：2026年12月25日</p>
    </div>
  </main>;
}
