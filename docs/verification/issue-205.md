# Issue #205 調査・停止記録

2026-12-29、Codex 実装担当。実装は未着手。本書は修正完了の証拠ではない。

## 再現

調査対象 SHA: `16e60a29b629bdf5c8acfaa82e0f3e67c4224e60`。
Node 24.22.3 の bin を PATH 先頭に置いて実行した。

| コマンド | exit code | 結果 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | lockfile の変更なし |
| `pnpm lint` | 0 | 成功 |
| `pnpm typecheck` | 0 | 成功 |
| `pnpm test` | 0 | 20 files / 261 tests passed |
| `pnpm build` | 0 | 修正前のビルド成功 |

ビルド後の `.next/server/app/services/ai.html` を検査し、次の class 属性を確認した。

```text
1 class="bg-secondary font-bold undefined"
1 class="flex min-w-0 flex-1 flex-col px-4 py-3 text-[13px] gap-2 undefined"
1 class="size-[7px] rounded-full bg-primary undefined"
4 class="undefined undefined"
```

通常テストとビルドの成功だけでは、本件の不具合を検出できない。
`tests/service-detail.test.tsx` は表示文字列の undefined を調べるが、Turbopack の class 出力を検査しない。

## 必須 CI と依頼の不整合

依頼は「新シナリオなし、既存 `tests/scenarios/issue-126/` を検証、CI・シナリオは変更しない」。
一方、現行 `.github/scripts/scenario-runner.mts` の `selectScenarios` は、実装 PR に対応する `issue-205/` がない場合、軽の例外を除きエラーにする。
軽の例外は content と docs のみであり、予定する `next.config.ts` と通常テストの差分には適用されない。

実際に既存の `selectScenarios` を Node 24.22.3 から直接呼び、次の入力で確認した（ネットワーク・秘密情報は使用せず、Issue lookup のみダミー）。

- PR: `Closes #205`、ブランチ `YusukeOhno16/issue-205-css-modules`、通常の実装 Issue
- 想定差分: `next.config.ts`、`tests/css-modules.test.ts`（未作成）
- available: 既存 `tests/scenarios/issue-126/pages.scenario.spec.ts`
- #126 は closed/completed、#205 は open
- 結果: `Error: Issue #205: シナリオ0件`、exit 1、発生場所 `scenario-runner.mts:98`

これは CI 全体を起動した結果ではなく、CI の選択処理を直接実行した再現。
今回の docs のみの Draft PR は軽の例外に該当するが、将来コード差分を加えた場合の問題は解消しない。
停止指示に従い、製品コード・テスト・シナリオ・CI・聖域を変更せず、main に返す。

## 再開する方針案と残件

推奨: 別の factory Issue/PR で、不具合修正 Issue と既存合格シナリオの対応方法を人が決める。
その変更が main に入った後、順番を再確認して取り込み、本 Issue の実装を再開する。
本 PR で CI の免除やラベル変更による回避は行わない。

修正候補は、CSS 変換後のファイル名を通常 CSS に固定する `as: "*.css"` を見直し、CSS Modules の判定を維持する最小修正。
Next.js のローカル型定義でも `as` は出力拡張子の変更と説明されている。実際の修正・効果検証は未実施。

main からの順番回答: #124 / PR #204 は next.config.ts を変更せず、重複なし。
原則 #124 → #205 → #128。本件が先に条件を満たせば #205 を先行可。
取り込み・マージの直前に `[ORDER-CHECK issue:205]` を再送する。

未完了: 根本修正、再発検出テスト、6ページ×2幅の撮影とキャンバス比較、他ページの前後比較、#126 を含む合格シナリオ、修正 SHA の全検証、Claude 独立レビュー、必須 CI、マージ。
