# Issue #40 の合格シナリオ

`environment.scenario.test.ts` は #103 の Vitest adapter から Terraform 1.16.6 を評価する。実認証情報・暗号文・state・HCP の plan/apply は使わない。起動・初期化・評価のエラーは検査失敗に読み替えない。

## #49 の合格シナリオで用いる入力契約の提案

2026-12-04、Codex による **AI の提案**。大野さんの決定ではなく、#49 の PR の Approve で確認いただく。

- `data.sops_file.secrets` の `data`（ドット区切りの文字列 map）と `raw`（復号した本文）を、同じダミー構造から両方指定する。属性名・型・機密属性は固定 provider `carlpett/sops` 1.4.1 の `providers schema -json` で確認した。`raw` は JSON で表し、YAML としても読める形にする。
- 入力は production / preview の各 map に文字列の値を持つ。未知環境と不正構造の拒否は `data.sops_file.secrets` の postcondition で観測する。これは将来の実装との検査上の契約案で、現行実装にその条件はない。
- 未存在の拒否対象も基盤上は `Missing expected failure` になる。シナリオ PR の赤だけでは、拒否が実装された証拠にならない。#40 の実装で全シナリオの成功と対象の存在を確認する。

`data` の生成は、固定版の以下の実装と照合した（空 map は葉を作らず、配列は添字、null は文字列 `null`）。

https://github.com/carlpett/terraform-provider-sops/blob/v1.4.1/sops/flatten.go

## 合格条件との対応

| 条件 | シナリオ |
|---|---|
| 同名キーを環境ごとに別の値・単一 target にする | 同名キーの検査 |
| 片方だけのキー、共有 fallback と development target を作らない | 本番 SMTP/宛先キー、production のみ、preview のみ、development の拒否 |
| 両環境の空 map を許容する | 空 map と非空の対照を同じテストで実評価 |
| 未知環境を拒否する | staging（値あり／空）、development |
| 不正構造を拒否する | 環境が文字列・配列・null、値が数値・真偽値・null・map・配列 |
| 本番専用キーが Preview に配られない | SMTP_USER / SMTP_APP_PASSWORD / CONTACT_FROM / CONTACT_TO のダミーと Preview 専用キーを全 resource の件数・値・target と照合 |
| provider schema の機密属性 | 環境分離とともに SOPS data/raw・各 resource.value の issensitive と sensitive=true を実評価 |

現行のフラット方式も、空入力だけなら0件になる。また現行 resource.value にも schema の機密属性はある。これらを単独で失敗させる期待値にはせず、環境分離の対照と合わせて検査する。

## 機械検査にしない項目

- 投入前の秘密値・復号全体を途中で nonsensitive 化していないこと。schema は機密属性を再付与するため、この検査だけでは検出できない。#40 の式・local を含む経路のソースレビューで補う（2026-12-04 の人の決定）。非秘密の環境名・キー名だけの列挙は区別する。
- 安定した resource ID の導出、既存 CI 用予約キーの配線維持は #40 のソースレビューで確認する。ID の文字列形式を本シナリオでは指定しない。
- 対象 SHA の HCP plan による既存 state の移行、意図しない削除・実際の target、人のレビュー記録。
- state の閲覧権限、秘密値失効、反映後の再デプロイ手順の文書確認。
- 通常の lint/typecheck/test/build と Terraform の構成検証は #40 の検証コマンドの証拠で確認する。
