# Issue #133 の合格シナリオ

`environment.scenario.test.ts` は #103 の Vitest adapter（`../terraform.mts`）から Terraform 1.16.6 を評価する。実認証情報・暗号文・state・HCP の plan/apply は使わない。値はすべてダミー。

## 決定（2026-12-25、大野。Issue #147・#133 に記録）

1. 本番だけに配るキー: `NOTION_TOKEN`・`CONTACT_NOTION_DATA_SOURCE_ID`・`SLACK_WEBHOOK_URL`・`SMTP_USER`・`SMTP_APP_PASSWORD`・`CONTACT_SEND_ENABLED`
2. `CONTACT_TO` は廃止する
3. 上のキーが Preview に配られる設定になっていたら、Terraform の postcondition で plan を失敗させる
4. `CONTACT_SEND_ENABLED` は SOPS の production マップに置く

## 入口の約束（AI の提案。PR の Approve で確認いただく）

- 入力は #40 のシナリオと同じ `data.sops_file.secrets` の `data` と `raw` で、同じダミー構造から作る。トップレベルの CI 予約キーも含める。
- 拒否は、#40 の入力検査と同じ `data.sops_file.secrets` の postcondition で観測する（`expectFailures`）。別の resource や check ブロックで拒否する実装は、この契約の外になる。
- 「Preview に配る設定」は、preview マップに上のキーがあること（値は問わない。空文字や `false` も含む）とする。
- 正しい配置の受け入れは、既存の単一 resource `vercel_project_environment_variable.secret` の全件数・`key`・`value`・`target` で照合する。各拒否のテストで同時に確かめ、「本番専用キーを含む入力を何でも拒否する」実装を合格させない。

## 合格条件との対応

| 合格条件（#147 の対象） | シナリオ |
|---|---|
| Preview に本番専用のキーが配られない | 6つのキーそれぞれを preview に置くと拒否（6件）。production にない状態で preview だけに置いても拒否（1件）。どちらも production への正しい配置は受け付け、production だけに配られることを照合 |
| 送信の有効化フラグが Preview で無効 | `CONTACT_SEND_ENABLED` を preview に置くと拒否（値 `true` は上の6件、`false`・空文字は別の2件）。production への配置は受け付ける |

## 機械検査にしない項目

- `CONTACT_TO` の廃止: #147 の対象条件ではない。#133 のソースレビューと docs で確認する。
- Vercel Firewall の回数制限、route への結線（環境変数から送り先を作る処理）: 2026-12-25 の決定で #147 の対象外。#133 のレビューと M2 の受け入れ確認で確かめる。
- Preview の API が送信しないこと（200 を返さない）: #42 のシナリオ（`tests/scenarios/issue-42/`）が検査済み。
- 実際の SOPS ファイルに置いたキー名と、HCP plan で実際に配られる先: 値の投入と apply は大野が行う。plan の内容は人が確認する。
- RUNBOOK の鍵の入れ替え手順: 文書の確認。
