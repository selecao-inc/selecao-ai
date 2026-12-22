# デザインの控え（M2・確定版）

Claude Design のキャンバスで作った確定デザイン（2026-12-22 大野確定）の控え。キャンバスは本人のログインが要るため、実装担当はここを正とする。

- `canvas/`：各画面・部品の元ファイル（`.dc.html`）と共通 CSS（`canvas/styles/site.css`）
- `screens/`：全ページの画面。PC は 1440px 幅を 960px に縮小、スマホは 390px 幅

このフォルダは**参考資料**で、本番のコードではない。`.dc.html` は Claude Design の形式（`<x-dc>` と `{{ }}` の差し込み）で、そのままでは動かない。実装は Next.js（App Router）と Tailwind v4 で作り直す。

## 画面と Issue

| 画面 | Issue | PC | スマホ | 元ファイル |
| --- | --- | --- | --- | --- |
| トップ | #124 | [PC](screens/pc-Main.jpg) | [スマホ](screens/sp-Main.jpg) | [`Main.dc.html`](canvas/Main.dc.html) |
| サービス一覧（よくあるご相談） | #125 | [PC](screens/pc-Services.jpg) | [スマホ](screens/sp-Services.jpg) | [`Services.dc.html`](canvas/Services.dc.html) |
| サービス詳細：AI導入・業務自動化・効率化 | #126 | [PC](screens/pc-ServiceAi.jpg) | [スマホ](screens/sp-ServiceAi.jpg) | [`ServiceAi.dc.html`](canvas/ServiceAi.dc.html) |
| サービス詳細：社内システム対応 | #126 | [PC](screens/pc-ServiceIt.jpg) | [スマホ](screens/sp-ServiceIt.jpg) | [`ServiceIt.dc.html`](canvas/ServiceIt.dc.html) |
| サービス詳細：システム・Web開発 | #126 | [PC](screens/pc-ServiceWeb.jpg) | [スマホ](screens/sp-ServiceWeb.jpg) | [`ServiceWeb.dc.html`](canvas/ServiceWeb.dc.html) |
| サービス詳細：セキュリティ顧問・相談 | #126 | [PC](screens/pc-ServiceSecurity.jpg) | [スマホ](screens/sp-ServiceSecurity.jpg) | [`ServiceSecurity.dc.html`](canvas/ServiceSecurity.dc.html) |
| サービス詳細：IT顧問・相談 | #126 | [PC](screens/pc-ServiceAdvisor.jpg) | [スマホ](screens/sp-ServiceAdvisor.jpg) | [`ServiceAdvisor.dc.html`](canvas/ServiceAdvisor.dc.html) |
| サービス詳細：開発チームへの参画 | #126 | [PC](screens/pc-ServiceTeam.jpg) | [スマホ](screens/sp-ServiceTeam.jpg) | [`ServiceTeam.dc.html`](canvas/ServiceTeam.dc.html) |
| よくある質問 | #127 | [PC](screens/pc-Faq.jpg) | [スマホ](screens/sp-Faq.jpg) | [`Faq.dc.html`](canvas/Faq.dc.html) |
| 会社概要 | #127 | [PC](screens/pc-Company.jpg) | [スマホ](screens/sp-Company.jpg) | [`Company.dc.html`](canvas/Company.dc.html) |
| プライバシーポリシー | #127 | [PC](screens/pc-Privacy.jpg) | [スマホ](screens/sp-Privacy.jpg) | [`Privacy.dc.html`](canvas/Privacy.dc.html) |
| 404 | #127 | [PC](screens/pc-NotFound.jpg) | [スマホ](screens/sp-NotFound.jpg) | [`NotFound.dc.html`](canvas/NotFound.dc.html) |
| お知らせ一覧 | #128 | [PC](screens/pc-News.jpg) | [スマホ](screens/sp-News.jpg) | [`News.dc.html`](canvas/News.dc.html) |
| お知らせ詳細 | #128 | [PC](screens/pc-NewsDetail.jpg) | [スマホ](screens/sp-NewsDetail.jpg) | [`NewsDetail.dc.html`](canvas/NewsDetail.dc.html) |
| お問い合わせ：入力 | #129 | [PC](screens/pc-Contact.jpg) | [スマホ](screens/sp-Contact.jpg) | [`Contact.dc.html`](canvas/Contact.dc.html) |
| お問い合わせ：確認 | #129 | [PC](screens/pc-ContactConfirm.jpg) | [スマホ](screens/sp-ContactConfirm.jpg) | [`ContactConfirm.dc.html`](canvas/ContactConfirm.dc.html) |
| お問い合わせ：完了 | #129 | [PC](screens/pc-ContactThanks.jpg) | [スマホ](screens/sp-ContactThanks.jpg) | [`ContactThanks.dc.html`](canvas/ContactThanks.dc.html) |

全体の部品・トークンは [デザインシステムの画面](screens/pc-DesignSystem.jpg)（[`DesignSystem.dc.html`](canvas/DesignSystem.dc.html)）と [`site.css`](canvas/styles/site.css) にある。実装は #119。

## ブレークポイント

- **760px 以下をスマホ**とする。境目はこの1つだけ
- PC とスマホで変わる値はトークン側で持つ（下表）。ページごとに px を書き分けない

## トークン

`site.css` 先頭の `:root`。実装では Tailwind v4 の `@theme` に移す。

| 種類 | トークン | PC | スマホ |
| --- | --- | --- | --- |
| 色 | `--c-bg` ベース | #FFFFFF | 同じ |
| 色 | `--c-primary` プライマリ（黒） | #16170F | 同じ |
| 色 | `--c-secondary` セカンダリ（淡い黄色） / `--c-secondary-line` 枠線 | #FFF8D9 / #EFE6C0 | 同じ |
| 色 | `--c-ink-2` 説明文 / `--c-sub` 補足 / `--c-faint` 薄い表示 | #3E4038 / #55574F / #A9A79C | 同じ |
| 色 | `--c-line` 枠線 / `--c-line-2` 罫線 / `--c-muted` 画面イメージの地 | #DDDBD1 / #EEEDE6 / #F4F3EE | 同じ |
| 文字 | `--fs-display` / `--fs-h2` / `--fs-h3` | 46 / 32 / 22px | 30 / 24 / 19px |
| 文字 | `--fs-lead` / `--fs-body` / `--fs-small` / `--fs-caption` | 17 / 16 / 14 / 13px | 16 / 16 / 14 / 13px |
| 余白 | `--container` / `--gutter` | 1200 / 32px | 1200 / 20px |
| 余白 | `--section-y` / `--hero-y` / `--header-h` | 88 / 72 / 80px | 44 / 28 / 60px |
| 角丸 | `--r-pill` / `--r-card` / `--r-panel` / `--r-field` | 999 / 20 / 24 / 16px | 同じ |

書体は本文 Noto Sans JP、英字ラベル Space Grotesk。行の高さは本文 1.8、見出し 1.4。

## 部品

| 部品 | 元 | PC | スマホ |
| --- | --- | --- | --- |
| ヘッダー | `Header.dc.html`（prop `current`） | メニュー横並び＋お問い合わせ。現在地に下線 | 社名・お問い合わせ・≡。≡ でメニュー（サービス6件・FAQ・会社概要・お知らせ・お問い合わせ・プライバシー）を開く。`aria-expanded` を切り替える |
| フッター | `Footer.dc.html` | 4列 | 社名の下に、サービス（2列）→ 会社・お問い合わせ（横並び）。リンクは押せる高さ 44px |
| 相談への誘導 | `CtaBand.dc.html` | 文とボタン横並び | ボタン幅いっぱい |
| ボタン | `.ds-btn` | primary（黒）／secondary（淡い黄色）／sm／block | 同じ |
| タグ・カード | `.ds-tag` / `.ds-card` | カードは枠線＋角丸20px、リンクはホバーで浮く | 同じ |
| ご依頼の前と後 | `.ds-ba`（サービス詳細） | 左に項目名、「いま」「これから」の2列。行の高さをそろえる（subgrid） | 「いま」「これから」それぞれを横スワイプ。右上の ← → で1件ずつ送る。端では矢印をグレーに。高さは表示中のカードに合わせる |
| 横スクロール | `.ds-scroller`（サービス詳細の「こんなご相談」ほか） | 中身はグリッドのまま、矢印なし | 1件ずつ横スワイプ（幅86%・スナップ）＋右上の ← →。`data-fit` 付きは高さを表示中の1件に合わせる |
| サービスへのリンク | `.ds-svc` | 名前・説明・「詳しく見る →」のカード | 説明を隠し「サービス名 →」の1行 |
| 主な対応内容 | `.ds-chips` | 枠のカード | タグの並び |
| ご依頼の流れ | `.ds-steps` | 4つのカード | 枠なしの縦リスト（STEP・見出し・一言） |
| 料金の目安 | `.ds-prices` | カード | 余白・文字を詰める。金額は `[ 〇万円〜 ]` のまま（後日決定） |
| よくあるご相談 | `.ds-consult`（サービス一覧） | 18件すべて | `.is-pick` の5件だけ先頭に出し、「すべてのご相談を見る（18件）」で残りを開く。将来はアクセス数で選び直す（M3 の計測と連動） |
| よくある質問 | `.ds-faq` | 枠のカード | 余白・文字を詰める |

横スクロールの動き（矢印・高さ合わせ）は `ServiceAi.dc.html` などの `componentDidMount` に参考の実装がある。実装ではクライアント部品にし、`prefers-reduced-motion` で動きを止める。

## 実装での扱い

- 文言は `.dc.html` のとおり。`[ ]` で囲んだもの（日付・金額・お知らせのタイトル）は差し替え前提
- `.dc.html` のインライン style は、トークンと Tailwind のクラスに置き換える。`site.css` の属性セレクタ（`[style*=...]`）は控えでの都合で、実装に持ち込まない
- 画面の「ご依頼の前と後」の画面イメージ（入力中・更新中の動き）は `/*sx-motion*/` の CSS が元。動きは「動きを減らす」設定で止める
- 画面にない状態（読み込み中・エラー・0件）は各 Issue の完了条件に従う

## 更新

デザインを変えたら、キャンバスで直してからこのフォルダを差し替える（同じ PR で画面も撮り直す）。
