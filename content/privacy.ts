// プライバシーポリシーの文案（Issue #91）。公開前の下書きで、「未確定」の項目は確定後に書き換える。
// 開示請求の手続き・国外での取扱い・Cookie 同意の追記は、専門家の確認後に決める（それまで公開しない）
export const PRIVACY = {
  title: "プライバシーポリシー",
  description: "株式会社セレソンのサイトにおける、Google アナリティクスによる外部送信について説明します。",
  draftNote: "公開前の文案です。「未確定」の項目は、確定後に記載します。",
  lead: "株式会社セレソン（以下「当社」）は、このサイトを閲覧される方の情報を、次のとおり取り扱います。",
  external: {
    heading: "利用者情報の外部送信（Google アナリティクス）",
    body: "このサイトでは、閲覧の状況を把握して内容を改善するため、Google LLC が提供する Google アナリティクス（GA4）を利用しています。ページを開くと、ブラウザから次の情報が Google LLC に送信されます。",
    items: [
      { term: "送信先", desc: "Google LLC（Google アナリティクス）" },
      {
        term: "送信される情報",
        desc: "閲覧したページの URL と参照元ページの URL（どちらもクエリ文字列とフラグメントを除く）、ページのタイトル、閲覧日時、ページのスクロールや外部リンクのクリックなどの操作、ブラウザ・端末の種類と設定（画面の大きさ、言語など）、IP アドレスなどの通信に伴う情報（おおよその地域の推定に使われます）、Cookie に保存される識別子",
      },
      { term: "利用目的", desc: "ページの閲覧数や訪問の数を集計し、サイトの内容と導線を改善するため" },
    ],
    optOut:
      "Google による情報の取扱いと、Google アナリティクスへの送信を停止する方法は、次のページをご覧ください。オプトアウト アドオンをブラウザに追加すると、送信を停止できます。",
    // 外部リンクのクリックも GA4 に送られるので、リンク先の URL にクエリを付けない
    links: [
      { label: "Google プライバシーポリシー", href: "https://policies.google.com/privacy" },
      {
        label: "Google のサービスを使用するサイトやアプリから収集した情報の Google による使用",
        href: "https://policies.google.com/technologies/partner-sites",
      },
      { label: "Google アナリティクス オプトアウト アドオン", href: "https://tools.google.com/dlpage/gaoptout" },
    ],
  },
  operator: {
    heading: "運営者・お問い合わせ",
    items: [
      // 所在地・代表者名は載せない（2026-12-04 大野さん決定、Issue #91）
      { term: "運営者", desc: "株式会社セレソン" },
      // 2026-12-04 大野さん決定（Issue #91）
      { term: "お問い合わせ窓口", desc: "yusuke.ohno@selecao.ai" },
      // 施行日は公開日。公開日が決まるまで日付を仮置きしない
      { term: "施行日", desc: "公開日（未確定）" },
    ],
  },
  revision: {
    heading: "改定",
    body: "このポリシーを変更する場合は、変更内容と施行日をこのページでお知らせします。",
  },
  back: "トップへ戻る",
} as const;
