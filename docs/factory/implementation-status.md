# 実装状況・未決事項・後続 Issue 候補

[設計書の入口](README.md) ｜ [工程と役割](workflow.md) ｜ [合格判定と保護](verification.md)

Issue #32 は設計書・AGENTS.md の入口リンク・ADR の追加までとし、以下の仕組みの実装や後続 Issue の起票はしない。クラウド実行はスコープ外。

## 現在の実装状況

| 確認できるもの | 根拠 |
|---|---|
| リポジトリの作業ルール | [AGENTS.md](../../AGENTS.md) |
| 指示ファイル検出、install・lint・typecheck・test・build | [CI](../../.github/workflows/ci.yml) |
| 聖域の所有者を `@YusukeOhno16` にする定義 | [CODEOWNERS](../../.github/CODEOWNERS)。Issue #45 で実装済み |
| PR と Issue の対応・変更範囲の判定（必須チェック `pr-guard`） | [ワークフロー](../../.github/workflows/pr-guard.yml)・[判定スクリプト](../../.github/scripts/pr-guard.mts)。規則・ラベルの意味・対応表は [verification.md](verification.md#pr-の識別と変更範囲の判定issue-46)。Issue #46（PR #57）で実装。2026-11-26、Issue #60 の受け入れ確認1〜6を完了（[結果](../RUNBOOK.md#pr-guard-の受け入れ確認issue-60)） |
| PR 必須・必須チェック `ci`・`pr-guard`・CODEOWNERS 承認必須を含む main 保護の定義 | [Terraform](../../infra/github.tf)。既存の運用記録は [RUNBOOK](../RUNBOOK.md#github-ブランチ保護) |
| シナリオの選択・実行と必須チェック `scenarios` の追加定義（Issue #47 / PR #69） | `.github/workflows/scenarios.yml`、`.github/scripts/scenario-runner.mts`、`tests/scenarios/` の共通設定。レビュー後の追加決定として factory の聖域パス判定と、factory / Dependabot の両型の completed 回帰を実装。main の必須チェックは `ci`・`pr-guard`・`scenarios`（2026-11-30 に API で確認）。2026-11-30、テスト用 Issue / PR で実 Preview を使った受け入れ確認を行い、各ケースの期待どおりの結果を確認した（[結果](../RUNBOOK.md#受け入れ確認の結果2026-11-30)）。途中で見つけたバグは #79（PR #80）・#86（PR #87）で修正した。Dependabot PR での実シナリオの回帰と、HCP の失敗原因と反映 run の内容、Dependabot の Preview job への secret の受け渡しは未確認 |

Issue #45 で CODEOWNERS と承認必須化を実装し、2026-11-16 に HCP 反映・受け入れ確認 1〜4 を完了した。一般の承認人数 0 人・管理者への適用を維持し、PR #54 の承認前 BLOCKED → 大野の承認後 CLEAN、PR #55 の承認なし CLEAN と、両 HCP plan の No changes を確認した。結果と証拠の確認者は [RUNBOOK](../RUNBOOK.md#聖域の承認issue-45) と Issue #45 に記録する。AI 用アカウントは #44、運用とトークン更新 #52 は [RUNBOOK](../RUNBOOK.md#ai-用-github-アカウントの運用) を参照。

後続項目と完了した保護の記録は下表に示す。工場長は製品投入前に、[シナリオ実行方式と保護の前提](verification.md#追加変更の手順と強制) が整ったか確認する。

## 未決事項

| 未決の内容 | 後続候補 |
|---|---|
| モデル名・版の最終選定。シナリオ作成・検証・振り返り、Gemini の具体的な割り当て | 担当割り当てとレビュー分離 |
| Dependabot の同じ head で先の run がキャンセルされると、集約 job `scenarios` が `failure` の check を残す。完了順が逆なら誤って BLOCKED になりうる。扱いは未決（[記録](../RUNBOOK.md#受け入れ確認の結果2026-11-30)） | 合格シナリオの実行（#47）の後続 |
| #69 のマージ commit の HCP status は `failure` のまま。後続の main は `success` で両 secret も存在する。失敗後の反映は大野が HCP の New run で実施した（自己報告）が、失敗の原因・run ID・plan / apply の内容・変えた権限の中身と、Dependabot の Preview job に secret が渡ることは未確認（[記録](../RUNBOOK.md#受け入れ確認の結果2026-11-30)） | 合格シナリオの実行（#47）の後続 |
| 危険度の完全なパス対応表と対象外パスの扱い | 危険度の機械判定 |
| 停止回数と結果分類の詳細な記録形式、同じ CI 失敗の識別方法 | 停止条件と結果の記録 |
| 指標の保存先・集計期間・所要時間の計測区間・数値目標、マージの区分 A の対象を広げる時期・基準 | 指標の収集・振り返り |

これらは推測で確定させず、後続の設計・運用で人へ確認する。決まっている運用ルールは workflow.md・verification.md に置き、この一覧では繰り返さない。

## 後続 Issue と候補

| 候補となる成果物 | 対象・確認したい完了条件 |
|---|---|
| 計画の保存・運用形式 | `docs/exec-plans/` の計画を次工程へ渡せる |
| 変更検出 CI（#46・#60、受け入れ確認完了） | PR の識別・変更範囲を必須チェック `pr-guard` で判定する。2026-11-26、PR #64〜#66 で #60 の確認1〜6を完了。ci 成功時の規則1・4による停止、正常 PR の CLEAN、同一 head の本文削除・復元、新 head への新しい判定を確認（[証拠](../RUNBOOK.md#pr-guard-の受け入れ確認issue-60)）。大野指示で #58 に先行。Actions policy 設定後と 12/02 以降の起動確認は #58 で行う |
| 合格シナリオの実行（#47、テスト PR での受け入れ確認完了・HCP と Dependabot に未確認あり） | 実装前は main の必須 CI を壊さず、実装 PR で必要なシナリオが必ず実行される。2026-11-30、シナリオ PR の反転・拒否、実装 PR の実 Preview 実行と取得不能、軽の例外、factory の免除、completed / not planned の回帰を確認（[証拠](../RUNBOOK.md#受け入れ確認の結果2026-11-30)） |
| CODEOWNERS と承認必須化（#45、反映・受け入れ確認完了） | PR #53（9590faa）の反映後、PR #54・#55 で承認の強制と HCP 差分ゼロを確認済み（2026-11-16）。同じ Mac の認証情報の隔離は #51 の後続判断 |
| 工場長の進行手順 | 分解・依存関係・変更ファイルの重なりから並行可否・統合順を決め、依存先と停止・再開の判断を記録できる |
| 検証役の証拠確認 | [証拠の要件](verification.md#合格判定に必要な証拠) に基づき判定し、次工程へ渡せる |
| 担当割り当てとレビュー分離 | [役割と権限](workflow.md#2-役割と権限) に従って担当・レビュー主体を記録し、実装の文脈を引き継がずレビューできる |
| 画面テスト | 現行のコンポーネントテストに加え、M2 の見た目・動作の合格条件を検証できる。人による目的達成の確認と分ける |
| Issue テンプレート | 作るもの・合格条件を発注時に記載できる |
| 危険度の機械判定 | パス対応表と対象外の扱いを確定し、[危険度](verification.md#4-危険度と承認) を CI で判定できる |
| 停止条件と結果の記録 | [停止・再開と結果](workflow.md#5-停止再開と結果の記録) に従い、状態・分類・対処・再開工程・回数・理由を残せる |
| 指標の収集・振り返り | [指標](workflow.md#6-指標) の保存・集計方法を決め、改善に使える |
| AGENTS.md の目次化 | 約 100 行の入口に整理し、詳細を `docs/` からツール非依存で読める |
| 反復違反ルールの lint・構造テスト化 | 振り返りで選んだルールを機械判定し、CI とブランチ保護で強制できる |

[マージの区分](verification.md#マージの区分2026-12-04大野決定issue-96) A の対象の拡大は実績を見て人が別途判断し、上記の整備だけで広げない。区分の判定は CI では強制していない（レビュー担当の確認と PR の記録による）。
