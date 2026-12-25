# ARCHITECTURE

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

HCP の認証用環境変数と、サイトへ渡す環境変数は別物。HCP の認証・復号鍵は Sensitive 変数、サイト用の値は `infra/secrets.enc.yaml` に暗号化して保存する。Terraform が復号し、同じ値を Vercel の `production` / `preview` に設定する（`development` は対象外）。キー名は公開可能な前提。復号後の値は state に含まれるため、state の閲覧権限も制限する。

## アプリと技術選定

以下の理由は現行実装・運用ルールとの対応を説明したもの。当初の代替案比較は設計書本文がリポジトリにないため未確認。決定と制約は [DECISIONS](DECISIONS.md) を参照。

| 選定 | 現状と採用理由 |
|---|---|
| Next.js / React / TypeScript | `app/` の App Router に画面・layout・metadata を集約し、Vercel の `nextjs` プロジェクトで配信する。ページはトップ `/` のみで（構成は下の「ページ構成」）、リクエストごとのデータ取得はなく、ビルド時に静的生成される。静的生成方針は `AGENTS.md` にあるが、`output: "export"` の設定ではない |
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
- **旧トップ専用の値**: `--color-dummy`・`--color-accent`・会話デモのアニメーションは #124 でトップを置き換えるときに消す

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

トップページはデザイン案G（[Issue #37](https://github.com/selecao-inc/selecao-ai/issues/37)）。文言・事例は仮のもので、ダミーの表示を含む。#124 で新しいトップに置き換える。

| ファイル | 役割 |
|---|---|
| `app/layout.tsx` | `<html lang="ja">`、書体 Noto Sans JP（400／500／700）と Space Grotesk（500／700）、ファビコン、共通のヘッダー・フッター。明るい配色のみ（ダークモードなし） |
| `app/page.tsx` | トップページ（サーバーコンポーネント）。ファーストビュー → 注目の事例 → サービス → 強み → 事例 → 問い合わせへの誘導。リンク先は当面ページ内アンカー。ヘッダー・フッターは layout の共通部品 |
| `content/home.ts` | ページの文言とダミーデータ（相談の例・工程・サービス・事例など）。文言の変更はここだけで行う |
| `components/ConversationDemo.tsx` | ファーストビューの会話デモとカテゴリのチップ（クライアントコンポーネント）。40ms ごとに経過時間から状態を求めて描画する。`prefers-reduced-motion: reduce` では動かさず、1つ目の相談の全工程完了を表示する。設定の変更も購読し、再生中に reduce になれば止めて全工程完了に戻し、解除されれば最初から再生する。スクリーンリーダーには `role="img"` の1枚の画像として伝える |
| `components/conversation-timeline.ts` | 会話デモの段階（入力 → 考え中 → 返信 → 工程 → 表示）の進み方。経過時間だけから表示状態を返す純粋関数で、画面から切り離してテストする |

テストは `tests/ui.test.tsx`（共通部品: ヘッダーの現在地・ドロワー、フッターのリンク先、パンくず、横スクロール、共通部品に色コードがないこと）、`tests/page.test.tsx`（見出し・注記）、`tests/conversation-timeline.test.ts`（段階の境目とループ）、`tests/conversation-demo.test.tsx`（reduced motion・再生開始・再生中の設定変更・解除・アンマウント時の片付け）。

## Notion の位置付け

README は設計書・マイルストーンの管理先として Notion を挙げている。Notion CMS を本命とする方針は [ADR-006](DECISIONS.md#adr-006-notion-cms-を本命とする) に記録するが、現時点で SDK・データ取得・再ビルド連携は実装されていない。構成図に CMS の通信経路は含めない。Notion 更新は Issue #7 の別担当作業。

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

既知の差: スマホの「いま」「これから」の題名は、`Scroller` が見出しの右に矢印の分の余白（88px）を常にとるため、キャンバスより早く折り返す。合わせるには #119 の `Scroller` に手を入れる必要があり、この Issue の範囲外とした。
