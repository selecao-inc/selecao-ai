# ARCHITECTURE

## Slack 通知（Issue #131）

`lib/contact/slack.ts` の `createSlackSink({ webhookUrl, fetch })` は `ContactSinks["slack"]` を返す。会社名・お名前・種別と #130 の `registration.url` だけを JSON で1回 POST する。本文・連絡先は送らない。特殊記法をエスケープし、メンション・書式・リンク展開を有効にしない。未設定・空文字の URL なら送らない。

通信失敗・非2xxは秘密値や外部エラー原文を含まないエラーで reject し、ログ出力・再送は行わない。main の判断で timeout は `SLACK_TIMEOUT_MS` の1か所に5秒と定義し、abort する。Slack の応答待ちで受付の応答が遅れすぎないため。環境変数から実ルートへの結線は末尾の #133 の節を参照。実送信は未確認で、検証は注入した fetch のモックだけを使う。

## 問い合わせ受付 API（Issue #42）

`POST /api/contact` は Node 環境で動作する。`lib/contact/schema.ts` を #129 の画面と共用し、JSON だけを受け付け、実際に読んだ本文を32 KiBで打ち切る。origin は `https://selecao.ai` と完全一致するものだけを許可する。

入力のキーは `name`・`email`・`phone`・`company`・`website`・`source`・`topic`・`message`・`privacyConsent`・`honeypot`・`utmSource`・`utmMedium`・`utmCampaign`・`utmTerm`・`utmContent`・`referrer`。長さ上限と選択肢はスキーマを正とし、2026-12-25 の Issue #42 の大野決定とキャンバスを反映する。未知のキーは送り先へ渡さない。任意欄は省略・空文字を許す。

BotID Basic は `instrumentation-client.ts` で POST の保護を登録し、ルートの `checkBotId()` と対にする。layout と共通部品は変更しない。送信無効・Preview・bot・検証不能・バイパスでは送り先を呼ばない。HTTP 契約は JSON 不正400、origin/bot403、本文過大413、形式415、入力422、送信無効/検証不能/登録障害503、登録成功後だけ200。応答は入力を含まない `{ ok: boolean }` と `Cache-Control: no-store`。

差し替え口は `lib/contact/sinks.ts` の `ContactSinks`。`notion(submission)` は `{ url: string }` を返し、完了後に `slack(submission, registration)` と `mail(submission)` を各1回実行する。後続の失敗は成功応答を変えず、再送しない。ログはサーバーで発行する request ID・結果分類・所要時間だけ。フォーム値・外部エラー原文・秘密値を保存/ログ出力しない。

実ルートは有効時に既存の実サービスの送り先を組み立て、送信無効・Preview のときだけ `unavailableSinks` を使う（詳細は #133 の節）。架空の登録成功を返さない。`createMockContactSinks()` はテスト専用で、実ルートから使用しない。実APIは #130〜#132、結線は #133 で実装。build とテストに実際の認証情報・外部送信は不要。画面は #129 が担当するため、この PR に画面・スクリーンショットはない。

## 問い合わせの Notion 登録（Issue #130）

依存は足さず、合格シナリオ（#144）の入口どおり `fetch` を注入して呼ぶ。`lib/contact/notion.ts` の `createNotionSink({ token, dataSourceId, fetch?, now? })` が `ContactSinks["notion"]` を作る。Notion「案件・契約先」DB のデータソースへ `POST https://api.notion.com/v1/pages`（`Notion-Version: 2025-09-03`、親は `data_source_id`）で1行だけ作り、応答の `url` を `{ url }` として返す。項目は Issue #130 のコメントの表どおり。名称は「【Web】会社名」、会社名が空なら「【Web】お名前」（2026-12-25 の大野決定）。プラットフォーム＝Webサイト、ステータス＝問い合わせ、問い合わせ日は送信時刻を `+09:00` で書く。流入元は UTM と参照元を `キー: 値` の行で1つのテキストにまとめる。

入力は rich_text の `text.content` にだけ入れ、Notion の書式として解釈させない（2000文字ごとに分割し、サロゲートペアの途中では切らない）。空の任意項目は送らない。相談サービス・きっかけはフォームの選択肢と照合し、一致しなければ送らずに失敗する（Notion に新しい選択肢を作らないため）。トークンかデータソース ID が空なら通信しない。10秒で打ち切り、HTTP 失敗・通信失敗・`url` のない応答はすべて固定文言の Error にして再送しない。ログは出さない。環境変数から実ルートへの結線は末尾の #133 の節を参照。実際の Notion への通信は未確認（モックのみ）。受付はメール254文字・Webサイト2048文字まで通すが、Notion の上限はメール200文字・URL 2000文字。超えた値は該当の項目に入れず、備考の末尾に空行を挟んで「メール: 値」「Webサイト: 値」の行で残し、登録は失敗させない（Issue #42 の大野決定・4回目）。流入元の行書式は Issue #42 の大野決定・3回目で承認済み（3回目の上限の変更は4回目で延期）。

## 自動返信メール（Issue #132）

`lib/contact/mail.ts` の `createMailSink({ sendMail })` は `ContactSinks["mail"]` を返し、入力されたメールアドレスだけに固定文の受付メールを1回送る。件名・本文は PRD「自動返信メール」の固定文の末尾に送信専用の案内を加えたもの（2026-12-22 大野決定、2026-12-25 訂正）。送信者が書いた内容（お名前を含む）は載せず、HTML 版は付けない。From は `株式会社セレソン <no-reply@selecao.ai>`、Reply-To は `info@selecao.ai`。

`createGmailSendMail({ user, pass })` は Gmail SMTP（`smtp.gmail.com:465`、接続時から TLS、証明書検証あり、接続・挨拶・無通信・DNS の待ちをそれぞれ10秒で打ち切る）の送信手段を作る。認証は `yusuke.ohno@selecao.ai` とこのサイト専用のアプリパスワード、From は別名を使う。user・pass のどちらかが未設定・空文字なら送信手段を作らず、sink は何も送らずに終わる。nodemailer のログは無効にし、送信失敗は原文を含まない一定のエラーで reject する。自動再送・宛先ごとの送信回数の制限はしない（制限は M2 では作らない。2026-12-25 大野決定）。

環境変数から実ルートへの結線は末尾の #133 の節を参照。実送信は未確認で、検証は注入した `sendMail` と nodemailer のモックだけを使う。

M1 の基盤と M2 のデザインの基盤・トップページの構成。根拠は [AGENTS.md](../AGENTS.md)、[package.json](../package.json)、[Next.js 設定](../next.config.ts)、[infra](../infra/README.md)、[CI](../.github/workflows/ci.yml)。外部サービスの実設定をこの文書作成時に再確認したものではない。

## 構成図

```mermaid
flowchart LR
  Dev[開発者] -->|PR / ソース・構成| GH[GitHub selecao-inc/selecao-ai]
  GH -->|PR / main push| CI[GitHub Actions ci]
  GH -->|VCS 連携・infra の plan / apply| HCP[HCP Terraform selecao-inc / selecao-ai]
  HCP -->|リポジトリ設定・main 保護| GH
  HCP -->|プロジェクト・ドメイン・環境変数| V[Vercel selecao-ai]
  GH -->|Git 連携・main が本番ブランチ| V
  Dev -->|手作業で DNS 管理| DNS[お名前.com]
  User[閲覧者] -->|名前解決| DNS
  User -->|HTTPS・DNS の参照先| V
```

HCP の VCS 連携は [infra/README.md のセットアップ記録](../infra/README.md#初回セットアップ済みissue-2) に基づく。Auto-apply は OFF（2026-12-24 に大野が設定画面で確認。[ADR-011](DECISIONS.md#adr-011-hcp-の-auto-apply-を-off-のまま運用する)）で、infra の変更はマージ後に大野が HCP で plan を確かめて Confirm & apply する。全 PR での plan の実行条件は未確認。DNS の設定値・確認方法と main の保護条件は [RUNBOOK](RUNBOOK.md) に集約する。

## 各サービスの役割と管理境界

| サービス | 役割 | 定義・記録 |
|---|---|---|
| GitHub | ソース・Issues・PR、Actions による検証。リポジトリ設定と main 保護は Terraform 管理 | `AGENTS.md`、`.github/`、`infra/github.tf` |
| HCP Terraform | `infra/` のリモート実行と state 管理。PR で plan をレビューし、人間の承認後に main へマージする。マージ後の run は、大野が plan を確かめて Confirm & apply して反映 | `infra/versions.tf`、`infra/README.md` |
| Vercel | Next.js のビルド・配信、Git 連携。本番ブランチは `main`、`www` は apex へ 308 転送 | `infra/main.tf` |
| お名前.com | `selecao.ai` の DNS を手作業で管理。Web 用と既存メール用のレコードを保持 | `RUNBOOK.md` の DNS 節（Terraform 管理外） |

HCP の認証用環境変数と、サイトへ渡す環境変数は別物。HCP の認証・復号鍵は Sensitive 変数、サイト用の値は `infra/secrets.enc.yaml` に暗号化して保存する。Terraform が復号し、環境ごとの値を Vercel の対応する単一 target（`production` / `preview`）に設定する（`development` は対象外）。キー名は公開可能な前提。復号後の値は state に含まれるため、state の閲覧権限も制限する。

## アプリと技術選定

以下の理由は現行実装・運用ルールとの対応を説明したもの。当初の代替案比較は設計書本文がリポジトリにないため未確認。決定と制約は [DECISIONS](DECISIONS.md) を参照。

| 選定 | 現状と採用理由 |
|---|---|
| Next.js / React / TypeScript | `app/` の App Router に画面・layout・metadata を集約し、Vercel の `nextjs` プロジェクトで配信する。トップの構成は下の「ページ構成」。リクエストごとのデータ取得はなく、ビルド時に静的生成される（お知らせを読むトップは1時間ごとに再生成。下の「お知らせの取得」）。静的生成方針は `AGENTS.md` にあるが、`output: "export"` の設定ではない |
| Tailwind CSS v4 | `app/globals.css` と画面のユーティリティクラスでスタイルを記述。デザインのトークン（色・文字・余白・角丸・影・動き）とスマートフォンの切り替え幅（`sp:` = 幅 760px 以下）は `globals.css` の `@theme` / `@custom-variant` に集約する（下の「デザインの基盤」）。CSS 処理は `next.config.ts` の Turbopack 設定にある |
| pnpm / 固定依存 | `packageManager` と lockfile に基づく frozen install を CI と開発で共用し、意図しない版の差を避ける。Node は `engines.node` を正とする |
| ESLint / TypeScript / Vitest | lint・型・画面テスト・build を同じ `ci` job で検証する。画面テストは `tests/page.test.tsx` |
| Terraform + HCP Terraform | GitHub・Vercel の管理対象を PR の差分と plan でレビューし、state と実行を HCP に集約する |
| SOPS / age | サイト用秘密情報を暗号化したまま Git で管理し、HCP の復号鍵から Vercel へ投入する |

版の正本は `package.json`、`pnpm-lock.yaml`、`infra/versions.tf`、`infra/.terraform.lock.hcl`。数値の一覧は重複管理しない。

## デザインの基盤（Issue #119）

決定値の正本は [docs/design/README.md](design/README.md)（キャンバスの控え）。実装ではトークンを `app/globals.css` の `@theme` に置き、ページ・部品は色コードや px を直書きせずにクラスで参照する。

| トークン（デザイン） | `@theme` の変数 | クラスの例 |
|---|---|---|
| 色 `--c-*` | `--color-bg`・`--color-primary`・`--color-on-primary`・`--color-secondary`・`--color-secondary-line`・`--color-ink`・`--color-ink-2`・`--color-sub`・`--color-faint`・`--color-line`・`--color-line-2`・`--color-muted` | `bg-primary`、`text-ink-2`、`border-line` |
| 文字 `--fs-*` | `--text-display`・`--text-h2`・`--text-h3`・`--text-lead`・`--text-body`・`--text-small`・`--text-caption`、`--leading-body`・`--leading-heading` | `text-display`、`text-small`、`leading-body` |
| 書体 | `--font-sans`（Noto Sans JP）・`--font-en`（Space Grotesk）。どちらも `next/font/google` | `font-en` |
| 余白 | `--container-content`・`--spacing-gutter`・`--spacing-section-y`・`--spacing-hero-y`・`--spacing-header-h` | `max-w-content`、`px-gutter`、`py-section-y`、`min-h-header-h` |
| 角丸・影・動き | `--radius-pill`・`--radius-card`・`--radius-panel`・`--radius-field`、`--shadow-hover`・`--shadow-btn`・`--shadow-float`、`--ease-spring` | `rounded-card`、`shadow-btn`、`ease-spring` |

- **スマホ（760px 以下）**: 境目は `sp:` の1つだけ。PC とスマホで変わる値（文字・gutter・section-y・hero-y・header-h）は `globals.css` の `:root` の上書きで切り替え、ページで書き分けない
- **動き**: ボタンはホバー・フォーカスで弾み、リンクのカードは浮く（`motion-safe:` のときだけ）。スクロールで浮かび上がる動きは `rise` クラス（`animation-timeline: view()` の対応ブラウザだけ）。`prefers-reduced-motion: reduce` ではどれも動かさず、最初から表示する

共通部品は `components/ui/`、その文言とリンク先は `content/site.ts`。

| 部品 | 役割 |
|---|---|
| `Header` | クライアントコンポーネント。PC はメニュー横並び＋お問い合わせ、現在地に下線（`aria-current="page"`）。スマホは ≡ でドロワー（サービス6件・FAQ・会社概要・お知らせ・お問い合わせ・プライバシー）を開き、`aria-expanded` を切り替える。Esc・中のリンクで閉じる。`current` を省くと URL（`usePathname`）から現在地を決める |
| `Footer` | PC は4列。スマホは社名の下にサービス（2列）→ 会社・お問い合わせ。リンクの高さ 44px |
| `PageHeader` | 各ページの先頭。パンくず（トップから。今のページはリンクにしない）・英字ラベル・h1・リード |
| `CtaBand` | 相談への誘導。スマホはボタンを横幅いっぱいに。`href` を省くと `/contact`（サービス詳細は `/contact?service=<ID>` を渡す。#126） |
| `Button` | `variant`（primary／secondary）・`size`（md／sm／nav／lg）・`block`。リンクとして描く |
| `Tag`・`Card` | タグ。カードは `href` を付けるとリンクになり、ホバーで浮く |
| `Scroller` | クライアントコンポーネント。PC は `className` のとおり並べ、スマホは1件ずつ横スワイプ（幅86%・スナップ）＋右上の ← →。端の矢印は押せない色。`fit` で高さを表示中の1件に合わせる。reduce では高さの動きとスクロールの動きを止める |

`app/layout.tsx` が全ページに `Header`・`Footer` を置き、各ページは `<main>` から書く。ファビコンはひらがな「せ」（`public/favicon.svg`・`public/favicon-180.png`。`metadata.icons` で読み込む）。

layout の担当範囲: #119 は書体・`metadata` の `title`・`description`・`icons`・`Header`／`Footer` の配置を持つ。#42 の BotID の初期設定や #122 のヘッダー設定（`next.config.ts`）は、この配置を変えずに足す。動的な params を `generateStaticParams` なしで使うページを足すときは、`usePathname` のため `Header` を `Suspense` で囲む必要がある（cacheComponents の制約）。

サービス詳細の URL は `/services/<ID>`（#120 のサービス ID: ai／it／web／security／advisor／team）。ページ本体は #125〜#129 で作るため、この時点ではヘッダー・フッターのリンク先の多くはまだ 404 になる。

## ページ構成

トップページは `docs/design/canvas/Main.dc.html`（Issue #124）。旧トップ（案G の会話デモ・`content/home.ts`）は #124 で消した。

| ファイル | 役割 |
|---|---|
| `app/layout.tsx` | `<html lang="ja">`、書体 Noto Sans JP（400／500／700）と Space Grotesk（500／700）、ファビコン、共通のヘッダー・フッター。明るい配色のみ（ダークモードなし） |
| `app/page.tsx` | トップページ（非同期のサーバーコンポーネント）。ヒーロー（`#top`。見出し・紹介文・「相談してみる」→ `/contact`・「サービスを見る」→ `#service`）→ サービス（`#service`。#120 の文章データの6件を `ServiceLink` で並べる）→ お知らせ（`listNews()` の新しい3件。0件なら一覧と同じ「お知らせはまだありません」）→ `CtaBand`。文言はキャンバスのとおりにページに書く |
| `components/home/AccountingScreen.tsx`・`hero.css` | ヒーローの背景に流れる会計ソフトの画面（飾り。`aria-hidden`）。12秒で1周する CSS の動き（`hero.css`。通常の CSS で、クラス名は `home-fx-` で始める。実装時は `*.module.css` のクラス名が undefined になる不具合（#205 で修正済み）があったため）で、`prefers-reduced-motion: reduce` では止めて全部を表示する。スマホでは出さない。金額が切れないよう、幅 1120px 未満では左の一覧を隠す（[DECISIONS](DECISIONS.md)） |
| `components/news/NewsRow.tsx` | お知らせの1行（日付・カテゴリ・タイトル → `/news/<slug>`）。#121 の `NewsItem` を受け取り、トップと一覧（#128）で使う |
| `lib/news/date.ts` | `formatNewsDate()`。公開日を JST の暦日で `YYYY.MM.DD` にする |

テストは `tests/ui.test.tsx`（共通部品: ヘッダーの現在地・ドロワー、フッターのリンク先、パンくず、横スクロール、共通部品に色コードがないこと）、`tests/page.test.tsx`（トップの見出し・ボタンのリンク先・背景の画面を読み上げないこと・サービス6件の順とリンク先・お知らせ3件と0件の文面、`NewsRow`、日付の整形）。合格シナリオは `tests/scenarios/issue-124/`。

## Notion の位置付け

README は設計書・マイルストーンの管理先として Notion を挙げている。Notion CMS を本命とする方針は [ADR-006](DECISIONS.md#adr-006-notion-cms-を本命とする) に記録する。お知らせの取得層は下の「お知らせの取得（Issue #121）」にある。本番の鍵の配布は #133 で済み、トップ（#124）とお知らせの画面（#128）が `listNews()` を使うが、本番での実際の Notion への通信は未確認（本番反映で確かめる）。そのため構成図に CMS の通信経路はまだ含めない。Notion 更新は Issue #7 の別担当作業。

## お知らせの取得（Issue #121）

Notion の「お知らせ」DB（データソース ID `43ea3f4b-617d-8178-b04f-000bf610cab1`。項目は [RUNBOOK](RUNBOOK.md#お知らせの更新notion)）から、画面（#124・#128）が使う形に変換して返す。画面は持たない。

| ファイル | 役割 |
|---|---|
| `lib/news/index.ts` | 入口。`listNews()`（公開中を新しい順）・`getNews(slug)`（無ければ `null`）は `"use cache"` と `cacheLife({ revalidate })` でキャッシュする。`revalidate = 3600` はここだけで定義する（Cache Components が有効なので、ページの route segment config にはしない）。`createNewsReader({ environment, token, source })` は取得元を差し替えられる中身で、公開関数もこれを通す |
| `lib/news/convert.ts` | Notion の応答の検証と変換（zod）。型 `NewsItem`・`Block`・`RichText` |
| `lib/news/notion.ts` | Notion API（`Notion-Version: 2025-09-03`）を `fetch` で呼び、カーソルをたどって全件を返す。失敗は状態コードだけの例外にする |
| `lib/news/mock.ts` | 鍵が無い非本番で使うモック12件（文面は【仮】）。本物と同じ変換を通す |

- **返すもの**: `NewsItem = { slug, title, date, category: "お知らせ", summary, blocks }`。`date` は JST の `+09:00` 付き ISO 8601（日付だけの公開日は JST の 0 時）。`summary` は「概要」、空なら本文の冒頭で、120字まで
- **出さない行**: 「公開」が true でない行（通信先で絞り、返ったデータでもう一度除く）、スラッグが半角英小文字・数字・ハイフンでない行、タイトル・公開日が無い行、カテゴリが「お知らせ」でない行。同じスラッグが複数あれば公開日が新しいほうだけ
- **文字**: rich_text は `type: "text"` だけを使い、メンション（人・ページ・日付）と数式は本文・タイトル・概要から捨てる（社内の名前を公開しないため）。`NOTION_TOKEN` は前後の空白を除き、途中に空白・改行・制御文字があれば通信せずに固定の文言で止める（鍵が例外の文言に入らないため）
- **本文**: 段落・見出し1〜3・箇条書き・番号付きの6種だけを `{ type, richText: [{ text, bold, href? }] }` にする。生 HTML・埋め込み・未知の種類は捨てる。リンクは URL として解釈でき、`https:`・`http:`・`mailto:` のものだけを残す（`javascript:`・`data:` や相対パスは文字だけ残してリンクを外す）。入れ子の子ブロックは取らない。HTML への描画は #128 の責務
- **環境と鍵**: `VERCEL_ENV` を優先し、Vercel の外（ローカル・CI の `next build`）は development、Vitest は test として扱う。鍵 `NOTION_TOKEN` はサーバー側だけで読む。本番で鍵が無ければ例外でビルドを止め、本番以外で鍵が無ければモックを返す（通信しない）。`NOTION_TOKEN` は #133 で本番だけに配るキーとして採用済み。データソース ID は定数 `NEWS_DATA_SOURCE_ID` で、環境変数にはしない（#133 の節）
- **失敗時**: 取得の失敗は空データにせず例外のまま返す。ビルド中ならビルドが失敗し、ISR の再生成中なら前回生成したページが出続ける（2026-12-25 大野決定。実配信での確認は #128 以降）
- **回数制限**: Notion の制限（平均 3 回/秒）に向けて、一覧の本文は1件ずつ順に取り、同時の通信数を1に抑える。間隔の制御はしないため、応答が速ければ超え得る。超えたときの 429 は例外として伝わる。実通信を始めるとき（#128 の本番反映）に、記事数に応じて間隔の制御が要るかを確かめる

テストは `tests/news.test.ts`（日付・スラッグ・リンクの許可・概要・重複・モックの形・通信のカーソルと失敗）。合格シナリオは `pnpm exec vitest run --config tests/scenarios/vitest.config.mts tests/scenarios/issue-121 --reporter=default`（#120 と同じ。設定の reporter を使うときは `SCENARIO_REPORT` に出力先が要る）。

## お知らせの画面（Issue #128）

デザインは `docs/design/canvas/{News,NewsDetail}.dc.html`。データは上の `listNews()` だけを使う。

| ファイル | 役割 |
|---|---|
| `app/news/page.tsx` | 一覧 `/news`。1ページ10件を #124 の `NewsRow` で並べる。2ページ目以降は `/news?page=N`、ページ送り（番号＋「次へ」）は `nav` で囲む。0件は「お知らせはまだありません」。範囲外・不正な `?page=` は `notFound()` |
| `app/news/paging.ts` | `?page=` の検証と切り出し（`paginate`）、ページの URL（`pageHref`） |
| `app/news/[slug]/page.tsx` | 詳細 `/news/<slug>`。日付・カテゴリ・本文・前後のお知らせ・「お知らせ一覧へ」。未知のスラッグは `notFound()` で HTTP 404 |
| `app/news/NewsBody.tsx` | 本文の描画。続いた箇条書き・番号付きを1つの `ul`・`ol` にまとめる。見出し1・2は `h2`、見出し3は `h3`（ページの `h1` は記事のタイトル）。文字は React のエスケープに任せ、生 HTML は出さない。リンクは取得層の `safeHref` を通ったものだけ |

- **日付**: 一覧の行は `NewsRow`、詳細は `formatNewsDate()`（どちらも #124）で、JST の暦日を `YYYY.MM.DD` にして `<time dateTime={date}>`（`+09:00` 付き）で出す。サーバーで整形するので、ブラウザの時差に左右されない（合格シナリオは UTC のブラウザで確かめる）
- **描画の方式（Cache Components）**:
  - 一覧は `?page=` を読むためリクエストごとに描画する（データは `listNews` の `"use cache"` で1時間保つ）。`?page=` を `<Suspense>` の中で読むと、一覧が読み込み完了の後に差し込まれる（React の表示の間引き）ため、ページの先頭で読み、`instant = false` で空の外枠を許す。そのため範囲外の `?page=` も HTTP 200 のまま 404 の画面になる（`noindex` 付き）
  - 詳細は `generateStaticParams` で公開中の全件をビルド時に生成する（0件のときは存在しないスラッグを1つ返し、ビルドを通す）。`ensureStatic = "navigation"` で、未知のスラッグも外枠を先に送らず完成を待つため、`notFound()` が HTTP 404 になる（Partial Prefetching の既定では 200 の外枠が先に出る）。後から公開された記事は初回のアクセスで生成して保存する
  - 詳細は `getNews(slug)` ではなく `listNews()` から探す。`getNews` は呼ぶたびに DB 全体を問い合わせるため、詳細の件数分の問い合わせを避ける（#121 の申し送り）。ただし `listNews` のキャッシュはビルドの処理（worker）ごとで、ビルド全体で1回とは限らない（レビューの模擬 Notion 12件・11 workers で、一覧の問い合わせ2回・本文24回）。実通信を始めるときに 429 が出ないかを確かめる（上の「回数制限」）
- **長い文字列の折り返し**: 一覧・詳細ページの `main` と本文の外枠に `overflow-wrap: anywhere`（`wrap-anywhere`）を付け、タイトル（`h1`・パンくず・前後のお知らせ）や本文に長い URL などがあってもスマホで横にはみ出さないようにする。子に引き継がれるので、共通の `PageHeader` は変えない

テストは `tests/news-pages.test.tsx`（ページ送りの計算、一覧の件数・リンク・ページ送り・0件・範囲外、詳細の表示・前後・未知のスラッグ・静的生成、本文の描画とエスケープ）。合格シナリオは `tests/scenarios/issue-128/`（Preview に対する Playwright）。

## 文章データ（Issue #120）

`content/{services,tags,consults,faq,company}.json` に確定キャンバスの文面を保存する。HTML・MDX の実行は不要なので JSON のみを使用する。取得口は `lib/content/{services,tags,consults,faq,company}.ts` の `getServices/getTags/getConsults/getFaq/getCompany`。`lib/content/schema.ts` が zod の型定義、`index.ts` の `parseContent` が型・ID重複・タグとサービス参照を検証する。サービスは ai/it/web/security/advisor/team 順に返す。ID は固定値で、文言から生成しない。相談の ID は c01〜c18。

編集時は `docs/design/canvas/` の確定文面だけを JSON に転記し、既存 ID を維持する。料金は仮値 `[ 〇万円〜 ]` 等を保持する。beforeAfter はラベルと前後の見出し・各カード内の表示文字列を保存し、画面や動きは #126 が担当する。会社概要は許可した8項目だけを受け付け、余分なキーはエラーにする。

`pnpm build` は最初に `scripts/validate-content.mts` を実行する。ページ未実装でも全 JSON を取得関数と同じ検証に通し、不正なら Next.js のビルド前に終了する。通常テストに加え `pnpm exec vitest run --config tests/scenarios/vitest.config.mts tests/scenarios/issue-120 --reporter=default` で合格シナリオを実行する。

2026-12-25 大野決定: 各相談の `isPick: boolean` でスマホ先頭5件を指定する。キャンバスの c01・c03・c06・c07・c12 が true、それ以外は false。将来選び直す際も5件にする。表示の開閉は #125 が担当する。サービス6件・タグ8種・相談18件、beforeAfter各3項目・流れ4件はスキーマで件数を検証する。件数を変えるときは仕様とスキーマを一緒に更新する。

## FAQ・会社概要・プライバシー・404（Issue #127）

`app/faq/page.tsx` は `getFaq()`、`app/company/page.tsx` は `getCompany()` の検証済みデータを表示する。会社概要は許可された7項目だけを列挙し、データの注記を添える。共通の PageHeader・CtaBand・Button を再利用し、共通部品は変更しない。

`app/privacy/page.tsx` は `docs/design/canvas/Privacy.dc.html` の10章を転記する。リンクは実際の問い合わせ URL に置き換える。外部サービスや解析の追加処理は行わない。`app/not-found.tsx` は存在しない URL の案内と6つの導線を表示する。スマホの主要ページリンクは2列とする。

2026-12-25 大野決定（Issue #127・PR #180 コメント）: FAQ 7件と現行の privacy 原稿を先に公開する。制定日はマージ日の JST 日付を入れ、そのコミットもレビューと CI を通す（現在の予定日は2026年12月25日。日付をまたぐ場合は更新して再検証する）。専門家確認は #129 の問い合わせフォーム公開前の条件とし、控えの第3・4・6章の Cookie 同意・GA/GTM と実際の機能の整合もそのときに確認する。解析機能は M3 の対象で、この PR では追加しない。専門家確認を済ませたという記録はない。

### サービス一覧（Issue #125）

`/services` は既存の content loader からサービス6件・相談18件・タグを取得する静的ページ。`components/services/ServiceLink.tsx` は確定デザインの `.ds-svc` に対応し、#126 の関連サービスでも利用できる。services 配下の layout は新設せず、ルートの Header / Footer を共用する。`.ds-ba`・`.ds-chips`・`.ds-steps`・`.ds-prices` は一覧では使わず #126 の担当範囲とする。

相談の開閉だけを `ConsultList` のクライアント状態に持ち、760px 以下ではデータの `isPick` 5件を先頭に表示する。PC は常にデータ順の18件。案内先は相談→タグ→サービスの参照を利用し、リンクに `data-track` と `data-consult` を付ける。ページ固有の見出し・説明は `docs/design/canvas/Services.dc.html` に従う。依存追加なし。

## サービス詳細（Issue #126）

`/services/<ID>`（ai／it／web／security／advisor／team）は `app/services/[slug]/page.tsx` の1つのテンプレートで作る。`generateStaticParams` で6件を静的生成し、それ以外の ID は `notFound()` で 404 の画面を出す（cacheComponents が有効なため `dynamicParams` は使えない。先にヘッダーまで流すため、404 の画面でも HTTP の状態は 200 になり、`noindex` が付く）。見た目の正は `docs/design/canvas/Service*.dc.html`。

上から、ページ見出し（`PageHeader`）→ ご依頼の前と後 → 主な対応内容 → こんなご相談 → ご依頼の流れ → 料金の目安 → ほかのサービス（#125 の `ServiceLink`）→ `CtaBand`。文章は `content/services.json`、相談は「相談→タグ→サービス」でたどった `content/consults.json` の分をデータの順に出す（0件なら見出しごと出さない）。見出しなどの固定の文言は `components/service/text.ts`。`main` の中のお問い合わせへのリンクには、すべて `?service=<ID>` を付ける（#129 のフォームの初期値）。

| ファイル | 役割 |
|---|---|
| `components/service/BeforeAfter.tsx` | ご依頼の前と後（`.ds-ba`）。PC は左に項目名、「いま」「これから」の2列で、行の高さを subgrid でそろえる。スマホは列ごとに #119 の `Scroller`（`fit`）で横スワイプにし、各カードに項目名を出す。`Scroller` の外枠を `display: contents` にして、見出しとトラックを列の subgrid に直接並べる |
| `components/service/screens.tsx` | 画面イメージ36枚（6サービス×前後×3）。`beforeAfter.*.items` の各配列を、並び順のとおりに差し込む（先頭は項目名）。items の並びを変えたら、ここも合わせる |
| `components/service/screen-parts.tsx` | 画面イメージの部品（ブラウザ枠・題名行・表・チャット・入力中の文字など）。トークン表に無い画面イメージ専用の色（キャンバスの値）は、ここの `tint` にだけ書く |
| `components/service/screen.module.css` | 画面イメージの動き（現れる・入力中・点滅・回転。キャンバスの `sx-*`）。すべて `prefers-reduced-motion: no-preference` のときだけ付ける。スマホでは入力中の文字を折り返して全部見せる |
| `components/service/Sections.tsx` | 主な対応内容（`.ds-chips`）・こんなご相談（`.ds-voices`、`Scroller`）・ご依頼の流れ（`.ds-steps`）・料金の目安（`.ds-prices`。金額は `[ 〇万円〜 ]` のまま） |

テストは `tests/service-detail.test.tsx`（各カードに items の文字列がすべて出ること、見出し・ほかのサービス・問い合わせリンクの `service`、相談の絞り込み、6つ以外の ID）と、ブラウザでの合格シナリオ `tests/scenarios/issue-126/`（2列の並び、390px の横送りと端の矢印、動きを減らす設定）。依存の追加はない。

Issue #205: `next.config.ts` の CSS loader は拡張子を維持する。`as: "*.css"` を指定すると `*.module.css` まで通常 CSS として扱われ、import したクラスが undefined になるため。Tailwind loader は全 CSS に引き続き適用し、CSS Modules のスコープと keyframes は Next.js の標準処理に任せる。`tests/css-modules.test.ts` は一時的な Next.js アプリに実設定の rules と `screen.module.css` を渡し、本番ビルドの HTML と CSS に全11クラスがスコープ付きで出ること、通常 CSS・Tailwind の出力が残ることを検査する。撮影・比較・再現結果は `docs/verification/issue-205.md`。

Issue #203: `Scroller` に省略可能な `reserveArrowSpace`（既定 `true`）を追加し、`BeforeAfter` の2列だけ `false` にする。スマホの「いま」「これから」はラベルの下の題名に列の幅を使え、キャンバスと同じ位置で折り返す。通常の見出しは従来どおり矢印分の88pxを確保する。PC の配置と横送りの処理、文章データは変更しない。撮影と検証の記録は `docs/verification/issue-203/README.md`。

## セキュリティヘッダー（Issue #122）

2026-12-25 の大野決定に従い、`next.config.ts` の `headers()` で全経路（404 を含む）に固定ヘッダーを付ける。proxy と nonce は使わず、静的生成・ISR を維持する。

- CSP: `script-src 'self' 'unsafe-inline'; frame-ancestors 'self'`。スクリプトの外部ホストは許可しない。Vercel BotID は自サイト経由で配信するため `'self'` で満たす。
- Next.js のインラインスクリプトを動かすため `'unsafe-inline'` を許す。XSS があった場合に CSP で防げる範囲は nonce 方式より狭い。利用者の HTML は表示せず、お知らせも生 HTML を通さない（#121）前提で受け入れた決定。M3 の GTM・GA4 追加時に方式と許可元を見直す。現時点では両者の外部スクリプトを許可しない。
- HSTS: `max-age=31536000`（1年）。サブドメインへの強制は追加しない。
- Referrer-Policy: `strict-origin-when-cross-origin`。
- Permissions-Policy: `camera=(), microphone=(), geolocation=()`（サイトが使わない機能を無効化）。
- X-Content-Type-Options: `nosniff`。

合格シナリオ `tests/scenarios/issue-122/` はトップからリンクで到達できる全ページと404のヘッダー、およびブラウザでの許可外スクリプトの拒否を確認する。通常の `pnpm test` とは別に実行する。画面の追加・変更はない。

## #133 の環境配布と実ルート（2026-12-25）

`app/api/contact/route.ts` は既存の `createNotionSink`・`createSlackSink`・`createGmailSendMail` / `createMailSink` を使い、リクエストごとに環境変数から送り先を作る。`CONTACT_SEND_ENABLED` が文字列 `true` のときだけ組み立て、Preview では組み立てない。handler の入力検証・BotID・送信無効503の判定は維持する。

Notion は `NOTION_TOKEN` と `CONTACT_NOTION_DATA_SOURCE_ID` を使う。片方でも未設定・空文字なら登録せず503となり後続通知も行わない。Slack は `SLACK_WEBHOOK_URL` が未設定なら送らない。SMTP は `SMTP_USER`・`SMTP_APP_PASSWORD` の片方でも未設定なら送信手段を作らない。Slack・メールの鍵不足は該当通知を送らず、Notion 登録成功の200は維持する（#42 の成功定義と既存 sink の契約）。`CONTACT_TO` は採用しない。自動返信先は投稿者、From は mail.ts の定数を使う。

Terraform は上記5キーと `CONTACT_SEND_ENABLED` の計6キーが preview マップにあれば、値が false や空文字でも `data.sops_file.secrets` の postcondition で拒否する。production マップから既存の単一 target resource へ配る。フラグも SOPS の production マップに置き、実値は大野が投入する。SOPS の実ファイルは AI が変更・復号しない。

#121 の作業コピーではお知らせ取得層も `NOTION_TOKEN` を参照し、`NEWS_DATA_SOURCE_ID` は定数なので追加のお知らせ用キーは不要（#121 のマージ時に再確認し、一致した）。Firewall の回数制限は費用のため今回は対象外（Issue #133 の大野の3回目の決定）。実 HCP plan/apply・本番送信の検証はモック検証とは別で、人が行う。
