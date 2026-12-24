# M2 着手前の棚卸し

記録: Codex、2026-12-22 JST。Issue #152 の調査成果物。
コードの基準は main / HEAD `c13f9b2e0cfe722d9b0afd1823a453f6cb3c6da2`。
参照したデザインは PR #151 の head `3be66421180ad9a41184948c05c4f456c0ab75c9`。`git fetch origin` 後に同ブランチの `docs/design/README.md`・canvas を読み取った。main にはまだ存在せず、この PR に取り込まない。
以下の GitHub 状態は調査時点のスナップショット。外部サービスの実設定・本番画面・秘密値は検査していない。

## 実装と扱いの見立て

「残す／作り直す／消す」は後続 Issue の作業案であり、この Issue で変更しない。根拠は各行のパスと Issue。

| 現在あるもの | 現状 | M2 の見立てと担当 |
|---|---|---|
| `app/page.tsx` | 案Gのトップ。会話デモ、ダミー事例、サービス、強み、CTA、ヘッダー・フッターを1ページ内に持つ。リンクはページ内アンカー中心 | 作り直す: #124。単なる準備中の文字だけのページではない |
| `app/layout.tsx` | 日本語、Noto Sans JP 400/500/700、会社名の metadata、明るい地色・本文15px | 土台を残して作り直す: #119 の共通表示・Space Grotesk・新トークンに合わせる。SEO拡張はM3 |
| `app/globals.css` | Tailwind v4 import、`@theme`、760px以下の `sp`、クリーム色と暫定青、会話デモ用アニメーション | 作り直す: #119。760px境界は残す。旧アニメーション除去は #124 の利用箇所撤去と順序調整 |
| `components/ConversationDemo.tsx`・`components/conversation-timeline.ts` | クライアント側の会話再生と経過時間の純粋関数。reduced motion対応 | 消す: #124 の指定。新ヒーローの画面イメージと同一部品とは扱わない |
| `content/home.ts` | 文言・相談例・工程・ダミー事例をTypeScriptで保持 | 消す: #124。#120 の JSON/MDX データとは並存期間を設け、先に消さない |
| `tests/page.test.tsx` | 旧見出し、ダミー注記、会話デモ、アンカーのフッターを検証 | 作り直す: #124 の新画面の検証へ |
| `tests/conversation-demo.test.tsx`・`tests/conversation-timeline.test.ts` | 再生段階、reduced motion、設定変更・解除、後始末を検証 | 消す: #124 の旧部品削除と同時。新しい動きの検証は別途追加 |
| `tests/pr-guard.test.ts`・`tests/scenario-runner.test.ts`・`tests/scenario-bypass.test.ts`・`tests/scenario-reporters.test.ts` | 工場の判定・実行・report・bypassの通常テスト | 残す: M2の画面変更で削除・弱化しない |
| `tests/scenarios/` の共通設定・fixture・reporter・Terraform adapter | 工場の保護された実行基盤 | 残す。変更が必要なら別factory Issueへ |
| `tests/scenarios/issue-41/content.scenario.test.ts` | 中止前のMarkdown読込のシナリオ | 消す担当は #148 のみ。#120には混ぜない |
| `tests/scenarios/issue-91/{ga4.scenario.test.ts,privacy.scenario.spec.ts}` | 中止前のGA4・privacy検証 | 消す担当は #149 のみ。#127には混ぜない |

`app/` にサービス・FAQ・会社概要・privacy・news・contact・APIルートはまだない。`components/` は上記2ファイル、`content/` は `home.ts` のみ。`lib/content/`・`lib/news/`・`lib/contact/` は後続Issueの新設候補（#120・#121・#42）。通常テストは `vitest.config.mts` で jsdom・`@/` aliasを使い、シナリオを除外する。従って `pnpm test` 成功だけでは合格シナリオ成功を意味しない。

## 依存・CSS・設定・環境変数

根拠: `package.json`・`pnpm-lock.yaml`。Node指定は24.x、pnpmは10.28.0。実行時依存は next 16.4.6、react / react-dom 19.3.1だけ。

開発依存は @playwright/test 1.65.1、@tailwindcss/turbopack / tailwindcss 4.3.5、@testing-library/dom 10.4.2、@testing-library/react 16.3.3、@types/node 24.19.4、@types/react 19.3.3、@types/react-dom 19.3.0、@vitejs/plugin-react 6.3.0、eslint 9.39.1、eslint-config-next 16.4.6、jsdom 30.1.3、typescript 6.0.3、vitest 5.1.2。すべて固定版。zod・Notion SDK・SMTP・BotIDはまだ依存にない。追加は担当Issueで固定版とlockfileを扱う。

`next.config.ts` は `cacheComponents: true`・`partialPrefetching: true` とCSS用Turbopack loaderだけ。`output: "export"`・CSP・headers設定はない。現行トップは静的生成方針だが、#121のISR・#122のnonceと両立する設計確認が必要（推測: nonce方式によって動的描画の範囲が変わる）。Tailwind設定の正本は `app/globals.css` のCSS内であり、旧トークンを新デザインの値へ単純に追加するだけでは旧ページへの影響がある。

`app/`・`components/`・`content/`・`next.config.ts` に `process.env` 参照はない。サイト用環境変数の投入は `infra/main.tf` と `docs/RUNBOOK.md`・ADR-004の現行契約ではフラットな値を production / preview 共通で配る。#40はこれを分離する未完了の前提。automation bypass用の予約キーは通常のVercel環境変数と別経路であり、#40・#49・PR #108 の確認対象から落とさない。ローカルの秘密ファイル・暗号文の復号・Vercelの実値は読んでいない。「参照なし」は「外部に変数が存在しない」という意味ではない。

## 工場が要求する順序と制約

根拠: `AGENTS.md`・`docs/factory/verification.md`・`docs/factory/implementation-status.md`・`.github/CODEOWNERS`・`docs/RUNBOOK.md`。

- 1 Issue = 1 worktree = 1 PR。ブランチの `issue-N-` と本文の閉じるIssue指定1件が一致し、Issueがopenであることを `pr-guard` がbase側で確認する。ラベル `scenario` / `factory` の意味を取り違えない。
- 実装とは別担当がシナリオを別Issue/PRで作り、人が承認して実装より先にマージする。実装PRは `tests/scenarios/` を変更できない。未実装モジュールのimport失敗ではなく、検査の失敗を反転合格させる。
- 必須チェックは記録上 `ci`・`pr-guard`・`scenarios`。実装対象シナリオとcompletedの回帰が必要。docs/contentだけの差分には対象0件例外があるが、既存回帰を免除しない。本PRはdocsだけの例外対象（#152）。
- CODEOWNERSは `tests/scenarios/`・`docs/factory/`・`.github/`・`infra/`・`AGENTS.md`・`vitest.config.mts` に大野の承認を要求する。`docs/factory/implementation-status.md` の事実記録だけの例外はあるが、本Issueでは触らない。
- `not_planned` の対象シナリオが残ると失敗する。#148・#149は対象フォルダの全削除だけの専用PR。中止Issueを先に閉じたまま放置しない。
- `app/`・`components/`・`content/`・依存は本番が変わるためC。認証・PII・APIなどBにも当たるものは独立レビュー2回を省略しない。docsだけでも未決仕様を採用すればAとは限らない。本計画は提案の記録であり採用決定ではない。
- implementation-statusに残るHCP反映内容・DependabotのPreview secret受渡し等の未確認を、基盤実装済みという理由で完了扱いしない。最新SHAのCI・シナリオ・レビューを実測して判断する。

## GitHub の状態

2026-12-22 JST に `gh issue view`（本文・コメント）・open一覧・`gh pr view/list` で確認。

| 対象 | 確認した状態 | M2への意味 |
|---|---|---|
| #40・#49 / PR #108 | 両Issue OPEN、PR OPEN・BLOCKED、head `a815cd9cf7feb5cada9a31948519550b75ed0e6d`、reviews空 | #49のシナリオ先行、その後#40。#108の契約案を承認済みとしない |
| #41 / #148 | OPEN。#41の12/22コメントで中止、代替#120。#148も未着手 | 旧シナリオ削除後に片付け。#41コメントではPR #109を閉じたと記録 |
| #91 / #149 | OPEN。#91の12/22コメントで中止、GA4はM3のGTM/同意へ。#149も未着手 | 旧シナリオの片付けを先行調整。#91コメントではPR #106を閉じたと記録 |
| PR #110・#111 | OPEN、upload-artifact 6→7 / download-artifact 7→8 | `.github/`更新。M2の製品PRへ混ぜない |
| PR #114 | OPEN、jsdom 30.1.3→31.0.1 | 通常テスト環境・lockfileが競合するため順序調整 |
| PR #117 | OPEN、vercel provider 5.24.1→5.33.2 | #40/#133とinfraの競合、固定adapterとの互換性確認が必要 |
| PR #118 | OPEN、minor-and-patch 6更新グループ | 依存追加群と競合。取り込み後に検証を取り直す |
| #150 / PR #151 | OPEN、デザイン控え。headは冒頭に記録 | この計画PRは#151のマージ後にマージする。head変更時は差分を再確認 |
| #42・#119〜#133 / #50・#134〜#147 | 全てOPEN。後者は先行シナリオ、#123には対応するシナリオIssueなし | 対応表と不足は `m2-plan.md`。この計画がマージされるまで実装に着手しない |

検証のSHA・コマンド・exit codeは本PR本文に記録する。本文・コメント・デザインの読み取りによる棚卸しであり、M2の画面や外部送信を動作確認したものではない。
