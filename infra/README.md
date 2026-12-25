# infra

Vercel プロジェクト `selecao-ai` とドメイン（`selecao.ai` / `www.selecao.ai`）、GitHub リポジトリと main のブランチ保護を Terraform で管理する。
state と実行は HCP Terraform（Organization `selecao-inc` / Workspace `selecao-ai`）。

## 管理しているもの

| リソース | 内容 |
|---|---|
| `github_repository.site` | 既存の `selecao-inc/selecao-ai` を import。説明・既存機能を保持、Squash のみ許可、マージ後のブランチ自動削除 |
| `github_branch_protection.main` | PR 必須・必須チェック `ci` / `pr-guard` / `scenarios`（#47 の追加分は HCP 反映未確認）・通常の承認人数 0 人・聖域の CODEOWNERS 承認必須・管理者にも適用・force push / 削除禁止 |
| `vercel_project.site` | `selecao-ai`・Next.js・Git 連携 `selecao-inc/selecao-ai`・本番ブランチ `main` |
| `vercel_project_domain.apex` | `selecao.ai` |
| `vercel_project_domain.www` | `www.selecao.ai` → `selecao.ai` へ転送 |
| `vercel_project_environment_variable.secret` | `secrets.enc.yaml` の production / preview マップをそれぞれ単一環境へ投入 |
| `github_actions_secret.scenario_bypass` | SOPS の CI 予約キーがある場合だけ GitHub Actions secret に渡す。Vercel 環境変数の一覧からは除外 |
| `github_dependabot_secret.scenario_bypass` | 同じ SOPS 予約キーを Dependabot secret にも渡し、依存更新 PR で Preview の回帰を実行する |

DNS はお名前.com で手作業管理（[docs/RUNBOOK.md](../docs/RUNBOOK.md)）。

## 反映の流れ

1. `infra/` を変更して PR を出す
2. HCP Terraform が PR に plan を出す（PR のチェック）。作成・変更・削除の内容を必ず確認する
3. main にマージすると、HCP Terraform が apply できる run を作り、plan を出す。Auto-apply は OFF のため、この run は plan の後に確認待ち（Needs attention）で止まり、自動では反映されない
4. 大野が HCP でその run の plan を確かめ、Confirm & apply する。マージ後の plan も、反映前に確かめる機会になる
5. run が Applied になったことと、反映の結果を確かめる

Auto-apply を OFF のまま運用するのは大野の決定（2026-12-24、[Issue #159](https://github.com/selecao-inc/selecao-ai/issues/159)、[ADR-011](../docs/DECISIONS.md#adr-011-hcp-の-auto-apply-を-off-のまま運用する)）。apply できる run（Plan and apply）が確認待ちのあいだ、HCP はそのワークスペースで次の apply できる run を始めない（[UI and VCS-driven run workflow](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/ui)）。Plan only（speculative plan）は apply できず、ワークスペースの run の待ち行列を無視するため、確認待ちの run があっても実行できる（[Run modes and options](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/modes-and-options)）。

手元で `terraform apply` はしない。plan は HCP の PR チェックで確認する。明示的に許可された場合のみ、HCP 接続済みの CLI から `terraform plan`（`-out` なしの speculative plan）を実行する。

### GitHub の初回取り込み（Issue #6）

`github.tf` の `import` ブロックは既存の `selecao-ai` を対象とする。初回 plan では repository の import と設定更新、main の保護作成が表示される。取り込みは承認後の HCP apply で行うため、手元で `terraform import` を実行しない。import ブロックは取り込み後も残せる。

必須チェックの定義は `github.tf` を正とし、追加後は HCP 反映と GitHub 必須欄を確認する。HCP Terraform のチェックは全 PR での実行条件が未確認のため必須化せず、`infra/` の変更時は plan をレビューする。`infra/` を変更しない PR でのチェック実行例と未確認事項は [RUNBOOK](../docs/RUNBOOK.md#github-ブランチ保護) を参照。通常の承認人数 0 人でも PR は必須で、管理者にも適用される。Issue #45 で聖域の CODEOWNERS 承認必須を定義した。2026-11-16 に PR #53（9590faa）の HCP 反映・受け入れ確認 1〜4 を完了した。PR #54 は承認前 BLOCKED → 大野の承認後 CLEAN、PR #55 は承認なし CLEAN、両 HCP plan は No changes。運用・対象 SHA・日時・run と確認者は [RUNBOOK](../docs/RUNBOOK.md#聖域の承認issue-45) を参照する。

初回導入の PR は plan 結果を本文に記載した時点で人間の承認待ちとする。エージェントはマージしない。マージ後、大野が HCP で plan を確かめて Confirm & apply する。apply 後の受け入れ確認は [RUNBOOK](../docs/RUNBOOK.md#github-ブランチ保護) に従う。

## 初回セットアップ（済み・Issue #2）

- HCP Terraform Workspace `selecao-ai`：VCS 連携 `selecao-inc/selecao-ai`、Working Directory `infra`、Auto-apply OFF（初回セットアップの記録は ON。2026-12-24 に大野が設定画面で「Auto-apply API, UI, & VCS runs」「Auto-apply run triggers」がどちらもチェックなしであることを確認）、Terraform 1.16.6、Execution mode Remote
- Workspace の環境変数（すべて Sensitive）：
  - `VERCEL_API_TOKEN` — Vercel チーム `yusukeohno16s-projects` のトークン
  - `GITHUB_TOKEN` — GitHub リポジトリ・ブランチ保護の管理用
  - `SOPS_AGE_KEY` — age 秘密鍵（`secrets.enc.yaml` の復号用）
- Vercel の GitHub App を `selecao-inc` に導入

Terraform の版を上げるときは、`versions.tf` の `required_version` と Workspace 設定を同時に変える。

### GITHUB_TOKEN の推奨設定と更新

HCP の `GITHUB_TOKEN` は **fine-grained personal access token（PAT）**。現在のトークン名は `hcp-terraform-selecao-ai`、有効期限は **2027-10-21**。値は記録しない。

現在の設定（2026-10-21 に Contents を変更）は、Repository access が `selecao-inc/selecao-ai` のみ、Administration: **Read and write**、Contents: **Read-only**、Metadata: **Read-only**。

推奨設定は次のとおり。

| 項目 | 設定 |
|---|---|
| Resource owner | `selecao-inc` |
| Repository access | Only select repositories → `selecao-ai` のみ |
| Repository permissions | Administration: **Read and write**、Contents: **Read-only**、Metadata: **Read-only** |
| Expiration | 有効期限を設定し、期限前に更新する。組織の有効期限ポリシーに従う |

- [x] 2026-10-21、PR #18 の apply 後に Contents を **Read-only** に変更。変更後の HCP **Plan only**（`run-pcGEpBM7hh9CLVEV`）で認証エラーなし・差分ゼロを確認済み（[Issue #6](https://github.com/selecao-inc/selecao-ai/issues/6#issuecomment-6318463699)）

発行者は対象リポジトリの管理権限を持つ人間とし、組織の承認が必要な場合は承認完了後に利用する。期限と更新担当者を管理し、期限前に次の手順で更新する。

1. `2027-10-21` より前に、同じ対象リポジトリと運用で確認済みの権限で新しい fine-grained PAT を再発行する。Contents は上記の確認済み設定どおり **Read-only** とする
2. HCP Terraform Workspace `selecao-ai` の Variables で、**Environment variable** の `GITHUB_TOKEN` を新しい値に置き換え、**Sensitive** を有効にする。トークンをコード・PR・ログに出さない
3. HCP の **Plan only** で認証エラーがないことと、意図しない差分がないことを確認する。更新確認には Plan only を使い、Plan and apply は使わない
4. 確認後に旧 PAT を失効させ、新しい有効期限を記録する。確認に失敗した場合は旧 PAT を失効させず、設定を見直す

設定項目と権限は GitHub の [PAT 管理手順](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)・[fine-grained PAT の権限一覧](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens) を参照。

## 手元での確認

```bash
cd infra
terraform fmt -check
terraform init -backend=false
terraform validate
```

## 秘密情報の追加手順

秘密情報は `secrets.enc.yaml`（SOPS / age 暗号化）にだけ置く。平文をコミット・PR 本文・ログに出さない。

前提：age 秘密鍵が `~/.config/sops/age/keys.txt` にあること。macOS の sops は既定でこの場所を見ないため、環境変数で指定する。

```bash
export SOPS_AGE_KEY_FILE="$HOME/.config/sops/age/keys.txt"
```

1. 編集する（エディタ上でだけ平文になり、保存時に再暗号化される）

   ```bash
   cd infra
   sops secrets.enc.yaml
   ```

   人が SOPS エディタで production / preview の文字列マップを編集する。省略した環境・空マップは投入0件。未知環境、文字列以外の値、不正な構造は拒否する。共有 fallback や development target はない。予約キー `GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET` だけは従来どおりトップレベルの文字列で、GitHub Actions / Dependabot 専用（Vercel へ配らない）。bypass の発行・登録は `docs/RUNBOOK.md` の「シナリオ CI の導入と bypass 登録」を参照。

   ```yaml
   production: {}
   preview: {}
   ```

2. 暗号化されていることを確認する（値が `ENC[...]` になっている）

   ```bash
   git diff infra/secrets.enc.yaml
   ```

3. PR を出し、plan で対象の環境・キー・単一 target と追加/変更/削除件数を確認する。resource ID は `jsonencode([環境名, キー名])`。値を ID に使わず、値の変更でアドレスは変わらない。

### #40 の移行と担当範囲

2026-12-24 の大野決定に従い、#40 は環境分離の仕組みだけを追加する。実キー・値は追加せず、既存 CI 予約キーだけの暗号化ファイルはそのまま受け付ける。旧契約の SMTP_USER / SMTP_APP_PASSWORD / CONTACT_FROM / CONTACT_TO は将来 production 専用、Preview は本番資格情報なし・送信無効。CONTACT_SEND_ENABLED は後続 API で文字列 true だけを有効とし、未設定は無効。CONTACT_TO のダミー検査と旧契約の記録を維持するが、現在は #133 の決定で CONTACT_TO を廃止し、CONTACT_FROM はコードの定数とした。production 専用6キーと鍵の入れ替え手順は RUNBOOK の #133 の節を参照。preview に6キーがあれば postcondition で拒否する。

既存ファイルにはトップレベルの CI 予約キーに加え、旧フラット形式の NOTION_TOKEN がある（#156）。初回の「CI予約キーだけ・plan差分0」は抽出漏れであり撤回済み。2026-12-24、大野が NOTION_TOKEN を production だけに配り Preview には配らないと決定した。人が SOPS エディタで既存値を production.NOTION_TOKEN へ移す。値の新規発行・変更はせず、CI 予約キーはトップレベルのまま維持、preview は空マップとする。手順は RUNBOOK の環境変数の節を参照。

main.tf の moved ブロックで旧 `secret["NOTION_TOKEN"]` を新しい `secret["[\"production\",\"NOTION_TOKEN\"]"]` へ引き継ぐ。固定 provider 5.24.1 は target を更新できるため、期待 plan は追加0・変更1・削除0。対象はこの Vercel 変数だけで、ID・key・value・sensitive を維持し、target から preview を外す。GitHub Actions / Dependabot secret と project/domain/repository/保護は変更0。SOPS の入力形式の移行はこの件数に含めない。

これは実 state の確認結果ではない。旧アドレスが state に存在しない場合や drift がある場合は件数が変わり得るため、大野が対象 SHA の HCP plan で moved の表示・同じ ID・target・件数と全対象を確認する。新規作成・削除・置換、値の意図しない変更、その他 resource の差分があれば止める。手元で state 操作・apply はしない。SOPS 編集前の旧形式は postcondition が拒否するため、移行前の HCP チェック失敗を合格と扱わない。

シナリオはダミーによる provider schema の sensitive を実評価するが、schema の再付与により途中の nonsensitive 化までは検出できない。式・local のソースレビューで値と復号結果全体を nonsensitive 化していないことを補う。非秘密の環境名・キー名だけは for_each 用に公開する。

注意：復号した値は HCP Terraform の state に保存される（plan の表示では隠れるが state には残る）。Workspace の state を閲覧できるメンバーを最小限に保つ。

暗号化の宛先（age 公開鍵）は `.sops.yaml` で管理する。鍵を差し替えたら `sops updatekeys secrets.enc.yaml` で再暗号化し、HCP の `SOPS_AGE_KEY` も更新する。
