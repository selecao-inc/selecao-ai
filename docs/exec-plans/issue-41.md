# Issue #41 実装計画

2026-12-04、Codex。起点は `origin/main` の `c13f9b2`。仕様の正本は Issue #41 本文「検査の入口と検証ルール」と、同日の制御文字に関する大野決定。

- `lib/content.ts` に server-only の取得入口、YAML と Markdown の検証、全原稿の重複検査、公開フィルタを実装する。固定版の `yaml`・`mdast-util-from-markdown`・`server-only` を追加する。
- `tests/content.test.ts` で制御文字 URL、YAML エラー、再読込を確かめる。fixture は OS の一時フォルダだけに作る。
- ARCHITECTURE・DECISIONS・RUNBOOK に独立した節を追記する。`content/home.ts`・`content/privacy.ts`・トップ部品・合格シナリオ・CI・ルールは変更しない。
- Node は package.json 指定の24系を使用。共通検証 G の5コマンドと、既存の Issue #41 シナリオ8件を実行し、対象 SHA と結果を PR に残す。
- PR 作成後に同じ worktree の別セッションで Claude の独立レビューを起動し、指摘を同じ PR で直す。10問の判定を双方が記録する。依存追加と取得入口のため区分 C とし、人の Approve を待つ。承認・マージ・配備は実行しない。

正式原稿・実績・画面接続・Notion 連携は対象外。仕様判断やシナリオ変更が必要なら実装を止めて報告する。
