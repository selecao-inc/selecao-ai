# DECISIONS

## Issue #42: BotID Basic と受付の成功条件

2026-12-25 の大野決定（Issue #42 のコメント）に従い、Notion 登録成功後だけ200、Slack・自動返信は登録後に各1回実行し失敗を分類だけ記録する。自動再送しない。任意項目のキー・上限・HTTP(S) URL制限・固定originも同日の決定どおり。

BotID Basic の既定のブラウザ保護とサーバーの basic 指定を対にするため `botid@1.5.17` を固定版で追加した。既存の zod は入力検証に再利用する。BotID 同梱 README の Next.js 15.3以降の手順に従い、`instrumentation-client.ts` で初期化する。Vercel 上では challenge の自動ルーティングがあるため、withBotId・手動 rewrite・layout の変更を追加しない。Deep Analysis・外部設定変更・鍵投入は行わない。開発時の既定の人判定も bypassed なら拒否する。

公式手順（2026-12-25 確認）:
https://vercel.com/docs/botid/get-started

決定記録（ADR）。ADR-001〜006 は M1 の記録（記録日：2026-10-28）。元の決定日・設計書本文の代替案比較は未確認。採用済みはリポジトリの実装・ルールで確認できるもの、方針は未実装のものを示す。理由は現行構成との対応として記録する。

## ADR-001: Next.js App Router を採用

- 状態：採用済み
- 背景：コーポレートサイトの土台として、まず準備中ページを公開する（[Issue #1](https://github.com/selecao-inc/selecao-ai/issues/1)）。
- 決定：Next.js / React / TypeScript と App Router、Tailwind CSS v4 を使い、静的生成を基本方針とする。
- 理由：`app/` にページ・共通 layout・metadata をまとめ、Vercel の Next.js プロジェクトと接続する構成に揃える。
- 影響：`src/` は作らない。現在は準備中ページのみ。静的 export 設定はなく、将来の CMS 取得方式は別途決める。
- 根拠：`AGENTS.md`、`app/`、`next.config.ts`、`package.json`、`infra/main.tf`。

## ADR-002: pnpm と版指定の単一ソース

- 状態：採用済み
- 背景：ローカルと CI で使う版の食い違いを避ける。
- 決定：Node の指定は `package.json` の `engines.node`、pnpm は `packageManager` に集約。依存は固定版で追加し、更新は Dependabot の PR で扱う。
- 理由：CI も同じ指定と `pnpm install --frozen-lockfile` を読み、複数ファイルに版を重複させない。
- 影響：`.nvmrc` 等は追加しない。依存追加は `pnpm add -E`。更新時は lockfile と全検証結果を確認する。
- 根拠：`AGENTS.md`、`package.json`、`pnpm-lock.yaml`、`.github/workflows/ci.yml`、`.github/dependabot.yml`。

## ADR-003: Terraform + HCP Terraform で構成を管理

- 状態：採用済み
- 背景：Vercel と GitHub の設定をコードで管理する（[Issue #5](https://github.com/selecao-inc/selecao-ai/issues/5)、[Issue #6](https://github.com/selecao-inc/selecao-ai/issues/6)）。
- 決定：`infra/` に定義し、HCP の Organization `selecao-inc` / Workspace `selecao-ai` で state と実行を管理。DNS はお名前.com で手作業管理する。
- 理由：構成変更と plan を PR でレビューし、main マージと反映を結び付ける。
- 影響：手元で apply しない。Auto-apply ON の記録があり、マージ前の plan 確認が必要（2026-12-24 に OFF を確認。この点は [ADR-011](#adr-011-hcp-の-auto-apply-を-off-のまま運用する) で置き換えた）。HCP の全 PR でのトリガー条件は未確認のため、必須チェックは `ci` のみ。DNS・保護・復旧の詳細は [RUNBOOK](RUNBOOK.md) を参照。
- 根拠：`infra/*.tf`、`infra/README.md`、`docs/RUNBOOK.md`。

## ADR-004: SOPS（age）でサイト用秘密情報を管理

- 状態：採用済み（M1 はサイト用の値なし）
- 背景：秘密情報を平文でリポジトリに置かず、Vercel の環境変数投入を構成管理する。
- 決定：`infra/secrets.enc.yaml` を SOPS / age で暗号化し、HCP の Sensitive 変数 `SOPS_AGE_KEY` で復号。#40 で production / preview の文字列マップを環境ごとに単一 target へ配る。環境・キー名だけから安定 ID を作り、値は sensitive を維持。未知環境・不正構造は拒否し、共有 fallback と development は設けない。既存のトップレベル CI 予約キーは GitHub 専用として維持する。
- 理由：暗号化済みファイルの変更を PR で扱い、手動の環境変数設定との乖離を避ける。
- 影響：キー名は秘密ではない前提。復号値は Terraform state に残る。2026-12-24 の大野決定により #40 は仕組みだけを実装し、実キー・値を追加しない。CONTACT_TO の旧契約とダミー検査を維持し、採用名・用途別配布・廃止要否は #133 で人が決める。鍵管理・移行の前提は [infra/README](../infra/README.md#秘密情報の追加手順)、追加・削除の運用は [RUNBOOK](RUNBOOK.md#環境変数の追加削除sops) を参照。
- 根拠：`infra/main.tf`、`infra/.sops.yaml`、`infra/README.md`、[Issue #2](https://github.com/selecao-inc/selecao-ai/issues/2)。
- #40 の移行決定（2026-12-24、大野）：既存 NOTION_TOKEN は production だけに配り、Preview から外す。人が SOPS 内の既存値を production.NOTION_TOKEN へ移し、Terraform の moved ブロックで旧アドレスを引き継ぐ。期待 plan は追加0・変更1・削除0（実 state と対象 SHA の HCP plan は人が確認）。新しいキー・値は発行せず、採用キー名と CONTACT_TO の廃止要否は引き続き #133 で決める。

## ADR-005: リポジトリの指示は AGENTS.md のみ

- 状態：採用済み
- 背景：ツール別の指示ファイルで、エージェント間の読み込み内容が分かれることを避ける。
- 決定：リポジトリの指示の正本はルートの `AGENTS.md`。ツール固有の指示ファイルは置かない。
- 理由：複数ツールが同じ作業ルールを参照できるようにする。
- 影響：CI は追跡ファイルを NUL 区切りで調べ、`CLAUDE.md` / `CLAUDE.local.md` / `CODEX.md` / `GEMINI.md` / `.cursorrules` を大文字小文字を区別せず検出して失敗させる。
- 根拠：`AGENTS.md`、`.github/workflows/ci.yml`、[PR #26](https://github.com/selecao-inc/selecao-ai/pull/26)。

## ADR-006: Notion CMS を本命とする

- 状態：方針（CMS 連携は未実装）
- 背景：README では設計書・マイルストーンの管理先に Notion を挙げている。Issue #7 と今回の依頼に Notion CMS を本命とする決定の記録が含まれる。
- 決定：今後の CMS の本命を Notion とする。M1 は GitHub docs を整備し、Notion 側からのリンク・M1 完了反映は別担当で行う。
- 理由：今回指定された方針を記録する。当初の選定理由・代替 CMS との比較は設計書本文を未確認のため断定しない。
- 影響：この決定だけで CMS 導入済みとは扱わない。対象データベース、公開項目、取得・キャッシュ・更新契機、認証情報の設計は実装前に要確認。
- 根拠：`README.md`、[Issue #7](https://github.com/selecao-inc/selecao-ai/issues/7)、Issue #7 の今回の作業範囲指定。現行 `package.json`・`app/` に CMS 連携はない。

## ADR-007: ソフトウェアファクトリー方式を採用（v0.1）

- 状態：方針（v0.1、仕組みは未実装。採用には人・大野のレビュー・承認が必要で、承認の有無は [PR #33](https://github.com/selecao-inc/selecao-ai/pull/33) の記録を確認する。記録日：2026-11-05）
- 背景：M2 トップページ（デザイン案 G）を最初の製品として流す前に、人が仕様・合格条件を決め、AI エージェントが計画・実装・検証・レビューを回す工場のルールを文書にする。
- 決定：ツール非依存の Markdown とスクリプトを知識・ルールの形式とし、工程・権限分離・合格シナリオ保護・危険度・停止条件・指標・ハーネスの構成を [設計書](factory/README.md) に定める。強制手段は CI・ブランチ保護・CODEOWNERS とする。
- 理由：ツールによる知識の分岐を避け、合格条件と確認した証拠に基づいて工程を進め、人は仕様・承認とハーネス改善を担うため。
- 影響：当面は全 PR を人がマージする。設計書自体も人の承認が必須。モデルの最終選定は未決。シナリオ保護などの仕組みは本 ADR で導入済みとは扱わず、設計書内の後続 Issue 候補として分離する。AGENTS.md の目次化やクラウド実行は今回行わない。
- 根拠：[Issue #32](https://github.com/selecao-inc/selecao-ai/issues/32)（仕様の正本）、[設計書 v0.1](factory/README.md)。

## ADR-008: AI 用アカウントを分け、聖域だけ CODEOWNERS 承認を必須にする

- 状態：採用済み（2026-11-16、大野決定。PR #53 の HCP 反映・PR #54/#55 による受け入れ確認 1〜4 を完了）
- 背景：AI と人が同じ GitHub アカウントで PR を作ると、人が自分の PR を承認できず、聖域の承認を強制できない。
- 決定：AI の push・PR 作成は machine account `selecao-agents`、承認は `YusukeOhno16` とする。bot はリポごとの外部コラボレーター（Write）とし、org メンバー・admin にはしない。`tests/scenarios/`・`docs/factory/`・`.github/`・`infra/`・ルート `AGENTS.md` を CODEOWNERS で大野の所有にする。`require_code_owner_reviews = true` を追加し、通常の承認人数 0 人・管理者への適用を維持する。
- 理由：作成と承認の主体を分けて、人による合格条件・工場ルール・保護設定の変更承認を必須にする。大野が選んだ「聖域だけ必須」に合わせ、通常の変更には一律の承認人数を課さない。ツール共通のアカウントをリポごとに招待して、必要な Write 権限に限定する。
- 影響：大野自身の聖域変更も bot から PR を出す。当面のマージは全 PR で人が行う。ローカル apply はせず、大野が HCP plan を確認する。承認人数 0 で強制できないと判明したら停止し、全 PR の承認必須化は人が判断する。同じ Mac に残る大野の認証情報による経路の隔離は #51 の後続判断とする。
- 根拠：Issue #44（コメントを含む）・#45・#51、`.github/CODEOWNERS`、`infra/github.tf`。運用・トークン更新 #52・反映後の確認は [RUNBOOK](RUNBOOK.md#聖域の承認issue-45) を参照。

## ADR-009: マージをグローバルルールの区分 A/B/C に従わせる

- 状態：方針（2026-12-04、大野決定。規則の改定は Issue #96、本記録は Issue #97。採用は両 PR への大野の判断による）
- 背景：グローバルルール `~/.agents/AGENTS.md` に「マージの境界線」が定められたが、このリポには「全 PR を人がマージする」定め（ADR-007・ADR-008 の影響）が残り、より厳しい規則として優先される。
- 決定：マージはグローバルルールの区分に従い、本文は複製しない。このリポの A は、本番の表示や動作が変わらない `docs/`（聖域を除く）とテスト（`tests/scenarios/` を除く）だけとする。`app/`・`components/`・`content/`・依存・聖域などは C とする。
- 理由：本番に影響しない変更では人の手数を減らし、main へのマージで本番に出る変更と工場のルールでは人の判断を保つため。
- 影響：ADR-007・ADR-008 の「全 PR を人がマージする」は、区分 A に限りこの決定で置き換える。両 ADR のほかの決定は変えない。CODEOWNERS・ブランチ保護・CI は変えず、区分の判定は CI で強制しない。区分 A の対象を広げるかは人が別途判断する。
- 根拠：[Issue #96](https://github.com/selecao-inc/selecao-ai/issues/96)、[Issue #97](https://github.com/selecao-inc/selecao-ai/issues/97)、[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)。

## ADR-010: 人の明示後の実装担当のマージと、事実記録の承認の例外を認める

- 状態：採用済み（2026-12-04、大野決定。規則の改定は Issue #100・PR #101、本記録は Issue #102）
- 背景：ADR-009 の後に、B・C を人が判断した後のマージ操作の担当、Approve の扱い、事実の記録だけの変更に求める承認を大野が決めた。
- 決定：B・C は人の明示の後、実装担当がマージできる。条件がそろった最新 SHA への大野の Approve は明示を兼ねる。main の取り込みだけのときの Approve の引き継ぎを含む条件は[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従い、ここに複製しない。`docs/factory/implementation-status.md` だけに事実を記録する変更は、CODEOWNERS の承認を不要とする。
- 理由：人の判断を残したまま、判断後のマージ操作と事実の記録にかかる人の手数を減らすため。
- 影響：ADR-008 の「`docs/factory/` を CODEOWNERS で大野の所有にする」と、ADR-009 の「聖域は C」「CODEOWNERS は変えない」は、上の事実記録の例外に限りこの決定で置き換える。ADR-007・ADR-008 の「全 PR を人がマージする」は、B・C のマージ操作についてもこの決定で置き換え、マージの判断は人に残す。ほかの聖域の承認（`tests/scenarios/` を含む）とブランチ保護は変えない。
- 根拠：[Issue #100](https://github.com/selecao-inc/selecao-ai/issues/100)、[Issue #102](https://github.com/selecao-inc/selecao-ai/issues/102)、[PR #101](https://github.com/selecao-inc/selecao-ai/pull/101)、`.github/CODEOWNERS`。

## ADR-011: HCP の Auto-apply を OFF のまま運用する

- 状態：採用済み（2026-12-24、大野決定。本記録は Issue #159）
- 背景：ADR-003 の影響には「Auto-apply ON の記録があり」とある。2026-12-24、大野が HCP のワークスペース `selecao-ai` の設定画面で、「Auto-apply API, UI, & VCS runs」「Auto-apply run triggers」がどちらもチェックなし（OFF）であることを確認した。#155 で PR #156 をマージした後の run は自動で反映されず、確認待ち（Needs attention）で止まり、大野が Confirm & apply して反映した。
- 決定：Auto-apply は OFF のまま運用し、HCP の設定は変えない。infra の変更は、マージ → HCP の run で plan を確かめる → 大野が Confirm & apply → 結果を確かめる、の順で反映する。
- 理由：大野の決定（Issue #159）。OFF を選んだ理由は Issue に記録がなく、ここでは推測しない。この記録は、リポジトリの記録を実際の設定と決定に合わせるために追加した。
- 影響：ADR-003 の理由「main マージと反映を結び付ける」と影響「Auto-apply ON の記録があり」は、この決定で置き換える。マージだけでは反映されないため、マージ後に大野の Confirm & apply が要る。ADR-003 のほかの決定は変えない。手順は [infra/README の反映の流れ](../infra/README.md#反映の流れ) と [RUNBOOK](RUNBOOK.md) に従う。
- 根拠：[Issue #159](https://github.com/selecao-inc/selecao-ai/issues/159)、[Issue #155](https://github.com/selecao-inc/selecao-ai/issues/155)、[PR #156](https://github.com/selecao-inc/selecao-ai/pull/156)。

## Issue #120: JSON のビルド時検証

Issue の指定どおり 既存の間接依存と同じ zod 4.6.7 を固定版で追加した。JSON は静的文章だけで MDX の実行が不要なため、追加の MDX 依存は導入しない。Node 24 の TypeScript 実行でビルド冒頭に検証し、ページから参照される前も不正データを検知する。依存追加の順序は m2-plan の #120 → #42 → #121 に従う。

2026-12-25 大野決定（main セッションから伝達）: スマホ先頭5件は各相談の `isPick: boolean` で持ち、c01・c03・c06・c07・c12 を true とする。文言と固定IDを維持したまま選び直せるようにし、常に5件を検証する。

## Issue #132: 自動返信メールの送信に nodemailer を使う

Gmail SMTP（465・TLS・証明書検証・timeout の指定）で送るため、nodemailer 10.6.7 を固定版で追加した。Node の SMTP 送信で広く使われ、型を同梱し、実行時の依存を持たない。最新の 11.x は着手時（2026-12-25）に公開から3日のメジャー更新直後だったため、公開から日数のたった 10.x 系を選んだ。更新は Dependabot の PR で行う。SMTP を自前で実装しないのは、TLS・認証・メールの組み立てを誤るおそれを避けるため。

## Issue #121: お知らせの取得層

2026-12-25 大野決定（Issue #121 のコメント）: 再生成は1時間（`revalidate = 3600`）。取得の失敗は前回のページを出し続け、エラー画面にしない。0件は一覧に「お知らせはまだありません」（表示は #128）。鍵が無い Preview・ローカル・CI はモックでビルドし、本番で鍵が無ければビルドを失敗させる。一覧は1ページ10件、2ページ目以降は `/news?page=2`（表示は #128）。

実装の判断（#121 の実装担当 Claude。レビューで確認する）:

- **SDK を入れない**: 使う API はデータソースの問い合わせと子ブロックの取得の2本だけなので、`@notionhq/client` を足さず `fetch` で呼ぶ。依存と lockfile が増えず、#42 との package.json の重なりも生じない。形の検証は既存の zod で行う。API が増えて手書きの通信が重くなったら SDK を検討する
- **データソース ID はコードに置く**: 秘密ではなく、DB を作り直すまで変わらないため `lib/news/notion.ts` の定数にした。#133 でもお知らせ用のキーは足さないことになった
- **鍵の変数名は既存の `NOTION_TOKEN`**: #40 で production だけに配った既存のキー。#133（PR #198）で本番だけに配るキーとして採用された
- **一覧も本文を持つ**: Issue の型 `NewsItem` は一覧でも `blocks` を持ち、概要が空のときは本文の冒頭が要る。記事数が少なく1時間ごとの再生成なので、本文を1件ずつ取る（同時の通信数は1。回数制限の上限までは保証しない。ARCHITECTURE の「回数制限」）
- **`summary` を足した**: Issue の型にはないが、DB の「概要」（一覧と OGP、空なら本文の冒頭、120字まで）を #128 が使うため、取得層で作る
- **2026-12-29 大野決定（PR #183 で推奨案を承認）**: 同じスラッグが複数あるときは、公開日が新しいほうだけを出す（スラッグは公開後に変えない運用で、重複は入力ミスとして扱う）。Notion の項目名・型が変わって全行が除外されたときは、エラーにせず0件の一覧（「お知らせはまだありません」）にする

## Issue #124: トップページ

実装の判断（#124 の実装担当 Claude。レビューで確認する）:

- **背景の会計ソフト画面の左の一覧を、幅 1120px 未満で隠す**（2026-12-30 大野が承認）: キャンバスの画面は幅に合わせて縮むだけで、左の一覧を出したままだと幅 761〜1063px で金額が欄からはみ出す（ブラウザで1pxごとに測った）。Issue の「金額が切れないこと」を満たすため、余裕を見て 1120px 未満では左の一覧（飾り）を隠す。一覧を隠せば 761px でも収まる。画面そのものはキャンバスどおりスマホ（760px 以下）だけで隠す（Issue のコメント）
- **お知らせの行 `NewsRow` と日付の整形はトップで作り、#128 が使う**（2026-12-29 main の [ORDER-CHECK] への返答）。トップ専用の前提を入れず、#121 の `NewsItem` を受け取る
- **トップのお知らせは新しい3件**（キャンバスの件数）。0件のときは一覧（#128）と同じ「お知らせはまだありません」を出す（2026-12-30 大野の決定、Issue #124 のコメント）
- **スマホのヒーローのボタンの左右余白を 28px にする**: キャンバスの値。共通部品 `Button` の md（32px）のままだと、幅 390px で2つのボタンが1行に収まらず折り返すため、ページ側で `sp:px-7` を付ける
- **依存は足さない**

## Issue #128: お知らせの画面

2026-12-25 大野決定（Issue #128 のコメント、#142 経由）: 一覧・詳細の各記事の日付は `time[datetime]` にタイムゾーン付きの ISO 時刻を持つ。検証データには UTC と JST で暦日が違う記事を1件以上入れる（モックの1件目がこれに当たる）。

実装の判断（#128 の実装担当 Claude。レビューで確認する）:

- **一覧はリクエストごとに描画する**: `?page=` を Suspense の中で読むと、一覧が読み込み完了の後に差し込まれ、表示が遅れる。ページの先頭で読み、`instant = false` にした。データは `listNews` のキャッシュ（1時間）を使うので、Notion への問い合わせは増えない
- **詳細は `ensureStatic = "navigation"`**: 未知のスラッグを HTTP 404 にするため（合格シナリオ）。既定では Partial Prefetching が外枠を 200 で先に送る
- **詳細は `listNews()` から探す**: 前後の記事にも一覧が要り、`getNews` を件数分呼ぶと DB 全体の問い合わせが件数分走るため。キャッシュはビルドの worker ごとなので、問い合わせがビルド全体で1回になるとは限らない（PR #202 のレビューで確認）
- **依存は足していない**

2026-12-29 の決定（main 経由。Issue #128 に記録）:

- **範囲外・不正な `?page=`**（#142 で未決だった点）: 404 の画面（`noindex`）にする。上の描画の方式のため、状態コードは 200 のまま
- **前後の向き**: 「前のお知らせ」＝1つ古い記事、「次のお知らせ」＝1つ新しい記事。端では片方だけを出す
- **ページ送りの「前へ」**（2026-12-29 大野決定。main 経由、Issue #128 に記録）: デザインどおり出さない。2ページ目以降は番号で戻る
