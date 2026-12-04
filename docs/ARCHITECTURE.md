# ARCHITECTURE

M1 の基盤と M2 のトップページの構成。根拠は [AGENTS.md](../AGENTS.md)、[package.json](../package.json)、[Next.js 設定](../next.config.ts)、[infra](../infra/README.md)、[CI](../.github/workflows/ci.yml)。外部サービスの実設定をこの文書作成時に再確認したものではない。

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

HCP の VCS 連携・Auto-apply は [infra/README.md のセットアップ記録](../infra/README.md#初回セットアップ済みissue-2) に基づく。全 PR での plan の実行条件は未確認。DNS の設定値・確認方法と main の保護条件は [RUNBOOK](RUNBOOK.md) に集約する。

## 各サービスの役割と管理境界

| サービス | 役割 | 定義・記録 |
|---|---|---|
| GitHub | ソース・Issues・PR、Actions による検証。リポジトリ設定と main 保護は Terraform 管理 | `AGENTS.md`、`.github/`、`infra/github.tf` |
| HCP Terraform | `infra/` のリモート実行と state 管理。PR で plan をレビューし、人間の承認後の main マージで反映 | `infra/versions.tf`、`infra/README.md` |
| Vercel | Next.js のビルド・配信、Git 連携。本番ブランチは `main`、`www` は apex へ 308 転送 | `infra/main.tf` |
| お名前.com | `selecao.ai` の DNS を手作業で管理。Web 用と既存メール用のレコードを保持 | `RUNBOOK.md` の DNS 節（Terraform 管理外） |

HCP の認証用環境変数と、サイトへ渡す環境変数は別物。HCP の認証・復号鍵は Sensitive 変数、サイト用の値は `infra/secrets.enc.yaml` に暗号化して保存する。Terraform が復号し、同じ値を Vercel の `production` / `preview` に設定する（`development` は対象外）。キー名は公開可能な前提。復号後の値は state に含まれるため、state の閲覧権限も制限する。

## アプリと技術選定

以下の理由は現行実装・運用ルールとの対応を説明したもの。当初の代替案比較は設計書本文がリポジトリにないため未確認。決定と制約は [DECISIONS](DECISIONS.md) を参照。

| 選定 | 現状と採用理由 |
|---|---|
| Next.js / React / TypeScript | `app/` の App Router に画面・layout・metadata を集約し、Vercel の `nextjs` プロジェクトで配信する。ページはトップ `/` のみで（構成は下の「ページ構成」）、リクエストごとのデータ取得はなく、ビルド時に静的生成される。静的生成方針は `AGENTS.md` にあるが、`output: "export"` の設定ではない |
| Tailwind CSS v4 | `app/globals.css` と画面のユーティリティクラスでスタイルを記述。色・差し色・アニメーション・スマートフォンの切り替え幅（`sp:` = 幅 760px 以下）は `globals.css` の `@theme` / `@custom-variant` に集約する。CSS 処理は `next.config.ts` の Turbopack 設定にある |
| pnpm / 固定依存 | `packageManager` と lockfile に基づく frozen install を CI と開発で共用し、意図しない版の差を避ける。Node は `engines.node` を正とする |
| ESLint / TypeScript / Vitest | lint・型・画面テスト・build を同じ `ci` job で検証する。画面テストは `tests/page.test.tsx` |
| Terraform + HCP Terraform | GitHub・Vercel の管理対象を PR の差分と plan でレビューし、state と実行を HCP に集約する |
| SOPS / age | サイト用秘密情報を暗号化したまま Git で管理し、HCP の復号鍵から Vercel へ投入する |

版の正本は `package.json`、`pnpm-lock.yaml`、`infra/versions.tf`、`infra/.terraform.lock.hcl`。数値の一覧は重複管理しない。

## ページ構成

トップページはデザイン案G（[Issue #37](https://github.com/selecao-inc/selecao-ai/issues/37)）。文言・事例は仮のもので、ダミーの表示を含む。

| ファイル | 役割 |
|---|---|
| `app/layout.tsx` | `<html lang="ja">`、書体 Noto Sans JP（`next/font/google`、400／500／700）、地の色。明るい配色のみ（ダークモードなし） |
| `app/page.tsx` | トップページ（サーバーコンポーネント）。ヘッダー → ファーストビュー → 注目の事例 → サービス → 強み → 事例 → 問い合わせへの誘導 → フッター。リンク先は当面ページ内アンカー |
| `content/home.ts` | ページの文言とダミーデータ（相談の例・工程・サービス・事例など）。文言の変更はここだけで行う |
| `components/ConversationDemo.tsx` | ファーストビューの会話デモとカテゴリのチップ（クライアントコンポーネント）。40ms ごとに経過時間から状態を求めて描画する。`prefers-reduced-motion: reduce` では動かさず、1つ目の相談の全工程完了を表示する。設定の変更も購読し、再生中に reduce になれば止めて全工程完了に戻し、解除されれば最初から再生する。スクリーンリーダーには `role="img"` の1枚の画像として伝える |
| `components/conversation-timeline.ts` | 会話デモの段階（入力 → 考え中 → 返信 → 工程 → 表示）の進み方。経過時間だけから表示状態を返す純粋関数で、画面から切り離してテストする |

テストは `tests/page.test.tsx`（見出し・注記・フッター）、`tests/conversation-timeline.test.ts`（段階の境目とループ）、`tests/conversation-demo.test.tsx`（reduced motion・再生開始・再生中の設定変更・解除・アンマウント時の片付け）。

## Notion の位置付け

README は設計書・マイルストーンの管理先として Notion を挙げている。Notion CMS を本命とする方針は [ADR-006](DECISIONS.md#adr-006-notion-cms-を本命とする) に記録するが、現時点で SDK・データ取得・再ビルド連携は実装されていない。構成図に CMS の通信経路は含めない。Notion 更新は Issue #7 の別担当作業。

## Markdown の文章・実績の読込（Issue #41）

`lib/content.ts` は `server-only` の取得入口。`getServices()`・`getService(id)`・`getCases()` は `content/services/*.md`・`content/cases/*.md` の YAML front matter と本文を検証する。フォルダ・原稿がない場合は空配列（個別取得は `null`）。正式原稿・テスト用ダミーは今回追加していない。既存の `content/home.ts` とトップ画面はこの入口へまだ接続していない。

公開モデル `ContentItem` は `id`・`title`・`summary`・`order`・`published`・`bodyMarkdown`。必須の前4項目と本文、型・未知項目・同種の ID/順序の重複を非公開原稿も含めて検証し、1件でも不正ならファイル名付きの `ContentError` で全体を失敗させる。その後 `published: true` のみを順序昇順で返す。未指定の `published` は非公開。任意の `dummy` は真偽値で、公開との同時指定を拒否する。

YAML は `yaml`、Markdown は `mdast-util-from-markdown` で構文解析する。HTML ノードを拒否するため、コード中の HTML 表記は許可される。リンク・画像は文字参照とエスケープを解釈後に検証し、使用される参照定義と自動リンクも対象。許可する URL は Issue #41 の契約どおりで、`//`・`/\\` と `/` 直後の制御文字を拒否する。取得は毎回同じ処理を通し、一覧と個別で要約を重複管理しない。`contentDir` オプションでテスト用の一時フォルダを指定できる。

Notion への移行時は、この入口の filesystem 読込と YAML/Markdown 変換を Notion の取得・変換へ置き換える。画面側には同じ公開モデルを渡し、公開フィルタと検証は取得境界に残す。Notion の項目対応・認証・キャッシュ・更新契機は ADR-006 のとおり別途決める。本文の表示部品は今回の対象外。
