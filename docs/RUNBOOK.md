# RUNBOOK

運用手順。全体構成は [ARCHITECTURE](ARCHITECTURE.md)、決定事項は [DECISIONS](DECISIONS.md)、インフラ定義・セットアップは [infra/README.md](../infra/README.md)。

既存の DNS・ブランチ保護の記録は確認日の時点のもの。環境変数の追加・削除、ドメイン変更、Rollback の手順は文書化のみ。HCP 操作とブランチ保護の確認結果は、各節の確認日・実施者・run を参照する。実施時は人間の承認を得て、対象 commit・plan・反映結果を PR に記録する。

## GitHub ブランチ保護

### シナリオ CI の導入と bypass 登録（Issue #47）

2026-11-27 大野決定。鍵の発行と SOPS への初回保存は大野が行い、GitHub Actions への転記は Terraform に任せる。`vercel_project_protection_bypass` は使わない。bypass を使う job に承認付き Environment は設けない。判断の理由・影響範囲と運用前提は `docs/factory/verification.md` の bypass 節を参照。

予約キーは **`GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET`**（トップレベルの文字列）。既存のフラットなアプリ用キーは変更しない。この1キーだけを Vercel の環境変数作成から除き、Actions と Dependabot の両 secret store に同名 `VERCEL_AUTOMATION_BYPASS_SECRET` として渡す。SOPS ファイルを分割したり、既存キーをネストへ移動しない。未登録なら両 resource は0件。空文字を登録した場合は plan/apply の precondition で失敗する。

2026-11-27、大野からの完了報告を Codex が記録: HCP 用 fine-grained token `hcp-terraform-selecao-ai` に Secrets: Read and write を追加済み。Administration RW・Contents RO・Metadata RO は維持。Vercel でメモ `GitHub Actions scenario runner (#47)` の bypass を発行し、selecao-ai にはこれ1件だけで、以前の bypass は存在しない。この鍵が最初の bypass として deployment のシステム環境変数にもなる。Claude が上記予約キーへ SOPS で保存し、クリップボードを消去済み（外部設定と消去の実施は大野・Claude からの共有情報で、Codex の再確認ではない）。Codex は暗号化ファイルの差分を復号せず確認し、暗号化された予約キー1行の追加と `sops.lastmodified` / `sops.mac` の更新だけで、他の内容が変わっていないことを確認した。この時点（2026-11-27）では、GitHub Actions secret への受け渡し・HCP apply・実 Preview の受け入れは未実施。その後の状況は[受け入れ確認の結果](#受け入れ確認の結果2026-11-30)を参照する。

大野の作業（リポジトリ直下で実施）:

追加で必要な権限（2026-11-27 のレビュー後の大野決定、**マージ前に必須**。2026-11-27 の時点では未実施。権限の設定は直接確認していない。2026-11-30 以降の状況は[受け入れ確認の結果](#受け入れ確認の結果2026-11-30)を参照）: HCP の fine-grained token `hcp-terraform-selecao-ai` に、対象リポジトリの **Dependabot secrets: Read and write** を追加する。既存の Administration RW / Contents RO / Metadata RO / Secrets RW は維持する。通常の Actions secret だけでは Dependabot の pull_request run に鍵が渡らないため、Terraform の `github_dependabot_secret.scenario_bypass` も同じ予約キーから作成する。手動で鍵をコピー・再保存する作業は不要。権限を足さずにマージすると、apply が一部反映後に secret の作成で失敗するおそれがあるため、先に権限を確認する。

固定版 `integrations/github 6.13.0` の `github_dependabot_secret.value` 対応は公式ドキュメントとローカル validate / mock test で確認する。GitHub REST API は、repository の Dependabot secrets の公開鍵取得に read、作成・更新・削除に write を要求する（組織全体の権限は追加しない）。

provider 固定版の資料:

https://raw.githubusercontent.com/integrations/terraform-provider-github/v6.13.0/docs/resources/dependabot_secret.md

GitHub の権限資料:

https://docs.github.com/en/rest/dependabot/secrets#create-or-update-a-repository-secret

1. HCP の fine-grained `GITHUB_TOKEN` に、このリポジトリの **Secrets: Read and write** を追加する。既存の Administration / Contents 権限は維持する。GitHub secret の値は HCP state にも残るため、state の閲覧権限を制限する。Actions job の `GITHUB_TOKEN` の権限とは別。
2. Vercel → selecao-ai → Settings → Deployment Protection → Protection Bypass for Automation で CI 用の鍵を発行する。最初の bypass は Vercel がシステム環境変数として deployment に公開する。既存 bypass の有無と表示を確認する。鍵は保護された Preview と本番 `*.vercel.app` の閲覧に使える。
3. コピーする前にクリップボード履歴・他端末との共有を無効化し、ターミナルのコマンド記録 (`set -x`) が無効な状態で作業する。値をチャット・Issue・PR・シェル引数・平文ファイルに貼らない。Vercel の鍵だけをクリップボードにコピーする。
4. age 鍵の場所を指定し、クリップボードから標準入力で SOPS に渡す。Python は JSON 文字列に変換するだけで、値をターミナルに表示しない。既存キーを保持したまま予約キーを設定する。`sops set --value-stdin` が利用できることを先に `sops set --help` で確認する。

```bash
export SOPS_AGE_KEY_FILE="$HOME/.config/sops/age/keys.txt"
```

```bash
pbpaste | python3 -c 'import json,sys; value=sys.stdin.read().strip(); assert value, "Clipboard is empty"; print(json.dumps(value))' | sops set --value-stdin infra/secrets.enc.yaml '["GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET"]'
```

5. 成功・失敗にかかわらず直後にクリップボードを空にする。履歴機能に残った場合はその履歴も人が削除する。

```bash
pbcopy < /dev/null
```

6. `git diff -- infra/secrets.enc.yaml` で新しい値が `ENC[...]` であること、既存キーを削除していないことを確認する。復号値をログへ出す `sops -d` は使わない。予約キー以外の意図しない変更があれば停止する。暗号化ファイルの変更も PR 経由で反映する。
7. HCP plan は Actions secret と Dependabot secret が各1件（計2 resource、値は非表示）で、同じ予約キーから渡ることを確認する。同名の `vercel_project_environment_variable` を作らず、既存 Vercel 環境変数を削除・置換しないことも確認する。`git_provider_options` の差分が `create_deployments` だけであることを人が見て承認し、[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従ってマージして HCP apply の成功を確認する。手元で apply しない。

導入と検証:

- ローカルの通常検証は実鍵なしでも通せる。factory のラベルだけでは対象外にせず、全変更パスとリネーム元が CODEOWNERS の聖域か、`FACTORY_EXEMPT_TESTS` に完全一致で列挙した工場本体の単体テスト4ファイルに収まる場合だけ対象 Issue の要求を免除する。`tests/` 全体や glob は許可しない。詳細と4ファイルの一覧は [合格シナリオの実行](factory/verification.md#合格シナリオの実行issue-47) を参照する。それ以外が混ざれば実装 PR と同じ検査（軽だけの差分には対象シナリオ0件の例外を適用）となり、factory / Dependabot でも completed の両型の回帰は必ず実行する。
- 導入時専用 bootstrap は削除した。#69 の base には runner がまだ無いため、新しい `scenarios` はこの導入 PR 自体では実行不能となる。導入前の必須チェック `ci` / `pr-guard` と人の plan / diff レビューで導入を判断し、マージ後の main で runner の実行と HCP の必須化を確認する。以前の head の bootstrap 成功を、新しい版の受け入れ結果として流用しない。
- main への導入後に workflow が利用できること、GitHub 必須欄に `ci` / `pr-guard` / `scenarios` があること、HCP の反映を確認する。定義だけで必須化済みとは報告しない。
- 鍵の登録・反映後、承認されたテスト用 Issue / PR で、検査失敗の反転、共通 fixture 未使用・常時成功・0件・起動エラー・timeout の拒否、同じ SHA の Preview 実アクセスと SHA 不一致・欠落拒否、軽の例外、factory + app/ の対象シナリオ要求、factory / Dependabot で両型の completed 回帰を実行することを確認する。head SHA・Actions run・exit code・件数を記録し、テスト PR はマージせず閉じる。
- Preview の取得は GitHub Deployments / statuses を使う。2026-11-27、Codex が deployments API（per_page=3）を取得した結果は空配列だった。設定の無効化が原因とまでは断定しない。`infra/main.tf` の `git_provider_options.create_deployments=true` を HCP で反映し、新しい deployment で GitHub への投稿と実際の環境名が Preview / Production に一致することを確認する。実データは fixture に反映する。既存 deployment の履歴が遡って作られるとは扱わない。投稿がない場合は別 URL に代替せず停止する。
- 今回のローカル検証には実鍵・実 Vercel Preview・HCP apply を使わない。実サービスでの受け入れ結果は未確認として別途追記する。

ローカル検証は Node / pnpm を `package.json` の版にそろえる。初回は `pnpm exec playwright install chromium` を実行してから通常の検証コマンドを実行する（CI は Chromium をインストールする）。Terraform は `versions.tf` の固定版で次を実行する。`terraform test` は全 provider を mock にし、鍵なし・環境別キー・予約キー・空の鍵・環境内の予約キー誤配置の5ケースを plan だけで検査する。実鍵の復号や HCP への plan / apply は行わない。

2026-11-27、Codex が Node 24.22.2 / pnpm 10.28.0 で install・lint・typecheck・test（7ファイル116件）を exit 0 で確認。実 Chromium で別 origin への redirect に header が漏れないことも含む。build は既存 Next.js 16.4.3 の脆弱性警告で初回 exit 1、同じコマンドの再実行は警告付き exit 0。依存更新は今回に含めていない。Terraform 1.16.6 の fmt / validate、mock test 4件、workflow の actionlint も成功した。実鍵・Vercel Preview の実アクセス・HCP apply・必須化の受け入れは未実施。

```bash
terraform -chdir=infra init -backend=false -lockfile=readonly -input=false
terraform -chdir=infra fmt -check
terraform -chdir=infra validate
terraform -chdir=infra test
```

漏えい・ローテーション時は旧 bypass を Vercel で失効させ、再発行した値を同じ予約キーに SOPS で保存し、PR → HCP apply で Actions / Dependabot の両 secret を更新する。Vercel のシステム環境変数の更新が既存 deployment に反映されるとは扱わず、必要な deployment の再作成も確認する。旧キーの失効から新キー反映まで Preview 検査は失敗する。失敗を隠してマージしない。

#### 受け入れ確認の結果（2026-11-30）

2026-11-30、Claude（実装担当）が bot `selecao-agents` で、Issue #47 の受け入れ確認を行った。計画は大野の確認を受けてから Issue #47 に記録した（[計画](https://github.com/selecao-inc/selecao-ai/issues/47#issuecomment-7278869887)）。以下の時刻は UTC。証拠は `gh pr view --json`、`gh api` の Actions run・check run・deployments、`gh run view --log` で取得した。

前提:

- main の必須チェックは `ci`・`pr-guard`・`scenarios`（`gh api repos/selecao-inc/selecao-ai/branches/main` の `required_status_checks`。2026-11-30 取得）。
- 途中で見つけた2件のバグは、確認を止めて別 Issue で直し、マージ後に再実行した。
  - #79（PR #80）: Preview 型が CommonJS 条件で共通 fixture を読み込めず0件になる。
  - #86（PR #87）: テストの終了時に残った横取りのエラーで exit=1 になる。
- 以下の結果は、特記がない限り #80 のマージ後（main `f8a0f3f` 以降）の run。
- テスト用 Issue と、各 Issue の使い方:

  | Issue | 種類 | 使い方 |
  |---|---|---|
  | #72 | 実装 Issue A | シナリオをテスト用 base にだけ置く |
  | #73 | 実装 Issue B | |
  | #74 | scenario Issue S | 本文に `シナリオ対象: #72` |
  | #75 | factory Issue F | |

- 実装 PR と completed 回帰は base のシナリオを使う。main にシナリオを入れないため、テスト用 base `acceptance/issue-47-base` を使った。中身は main と、`tests/scenarios/issue-72/` の常に成功する Preview 型・Vitest 型の各1件。
- テスト用 base は保護の対象外。そこへ向けた PR の mergeStateStatus は、main の必須チェックを反映しない。判定の証拠には scenarios の run・ログを使う。
- event はすべて `pull_request`。ただし最後の行は `push`。

| 確認 | PR / head | run / scenarios check | 結果（期待どおり） |
|---|---|---|---|
| 1a シナリオ PR・テスト0件 | #76 `ab5f403` | `46422039442` / `141859589380` | 失敗。`Issue #72: シナリオ0件`。BLOCKED（#80 の前、Preview 不使用） |
| 1b シナリオ PR・わざと失敗（Preview＋Vitest） | #76 `016ec2c` | `46434633978` / `141904218445` | 成功。両型とも `planned=1, executed=1, exit=1, assertion` → `Issue #72: 合格 (fail)`。deployment `8167944195`（`Preview`・`vercel[bot]`・sha 一致） |
| 1c 何も検査しない | #76 `e882b31` | `46444071830` / `141937670952` | 失敗。両型とも `passed, exit=0` → `不合格 (fail)`。#87 の前は Preview が `passed, exit=1` だった（head `0c066bc`、run `46435139909`） |
| 1d 読み込み時の例外（起動エラー） | #76 `085b3c0` | `46439808879` / `141922070467` | 失敗。両型とも `planned=0, executed=0, exit=1`。下の注を参照 |
| 1e 終わらない待機（timeout） | #76 `ab90b60` | `46440211918` / `141923946843` | 失敗。両型とも `planned=1, executed=1, exit=1, error` |
| 1f `@playwright/test` を直接 import | #76 `b1ace76` | `46440679710` / `141925588092` | 失敗。Preview は `assertion` だが共通 fixture の印が無く reporter が error を記録 → `不合格 (fail)` |
| 2a 実装 PR・常に成功（Preview＋Vitest） | #78 `a8eca8f` | `46434611709` / `141903895192` | 成功。両型とも `passed, exit=0` → `合格 (pass)`。deployment `8167938949`（`Preview`・`vercel[bot]`・sha 一致） |
| 2b ビルド失敗で Preview 取得不能 | #78 `d1cf3d5` | `46435183672` / `141912127594` | 失敗。plan（check `141905149637`）が約10分待ち、`同じ SHA の成功した Vercel deployment を取得できません`。deployment `8168012853` は `failure` |
| 3a 実装 PR・`app/` 変更・シナリオ0件 | #77 `745bf10` | `46422095919` / `141859687403` | 失敗。`Issue #73: シナリオ0件`。BLOCKED（#80 の前、Preview 不使用） |
| 3b 実装 PR・`docs/` だけ | #77 `38b609b` | `46422360153` / `141860581993` | 成功。`軽の変更のみ、シナリオ0件の例外` → `PASS (0 グループ)`。ci・pr-guard 成功で CLEAN（#80 の前、Preview 不使用） |
| 4 completed 回帰（docs だけの実装 PR） | #88 `08a70a3` | `46444550789` 1回目 / `141939637885` | 成功。`Issue #73: 軽の変更のみ…` と、completed の #72 の回帰（両型 `passed, exit=0`）→ `PASS (1 グループ)` |
| 5a factory PR・`docs/factory/` だけ | #89 `7a5e94c` | `46444560061` / `141938953008` | 成功。`factory・全変更が聖域か工場の単体テスト: 対象 Issue の要求を免除（回帰は実行）`、#72 の回帰（両型 `passed`）→ `PASS (1 グループ)` |
| 5b factory PR に `app/` を追加 | #89 `ff455e2` | `46445153248` / `141940638024` | 失敗。`Issue #75: シナリオ0件`（plan check `141940508192`）。pr-guard は成功 |
| 7 not planned の回帰 | #88 `08a70a3` | `46444550789` 2回目 / `141942794108` | 失敗。#72 を not planned で閉じ直して再実行し、`Issue #72: not_planned で閉じています。シナリオ PR で削除してください` |
| Production の環境名 | main `e6ac083` | `46443851553`（push） | deployment `8169227548` が `environment=Production`・`vercel[bot]`・`success`・`*.vercel.app`。runner の想定と一致。main は `PASS (0 グループ)` |

注:

- 1d: 最初は存在しないモジュールの import で試した（head `bba6d0b`、run `46437575048`）。Vercel のビルドが `tests/scenarios/` も型検査して `Failed to type check` で止まり、Preview 取得不能で失敗した。型エラーのあるシナリオは、Preview が作られずに必ず失敗する（安全側）。収集エラーの経路を確かめるため、型検査を通る読み込み時の例外（1d）で再確認した。
- 1b・2a の Preview job は、bypass 付きの事前アクセス（HTTP 200）を通過した。deployment の作成を待って取得したことも確認した（2a の初回、#80 の前: plan 開始 12:48:19、deployment 作成 12:49:10）。
- Dependabot: PR は操作せず、#70・#71・#36 の run を観察した。後の run は `Dependabot: 対象 Issue の要求を免除（回帰は実行）` → `PASS (0 グループ)` で成功した（例: #70 run `46415984351`、#71 run `46416388278`）。Dependabot PR の base は main で、main にシナリオが無い。そのため、実シナリオの回帰の実行は未確認（単体テストの範囲）。
- 気づき（記録のみ・未対応）:
  - Dependabot の同じ head で `pull_request` run が2件起動すると、先の run が concurrency でキャンセルされる。その run の集約 job `scenarios`（`if: always()`）が `failure` の check を残す（#70 run `46415983378`、#71 run `46416386864`）。後の run の成功が新しいため通ったが、完了順が逆なら誤って BLOCKED になりうる（安全側）。
  - plan は deployment が `failure` になっても打ち切らず、約10分の待機の終わりまで待つ（安全側）。

HCP と secret の反映（2026-12-03 に GitHub API で取得。secret は名前と日時だけを見て、値は取得していない）:

- #69 のマージ commit `4ff62de` の HCP status（`Terraform Cloud/selecao-inc/...`）は、12:08:55 に `failure`（`1 failed`）で終わったままである。
- Actions secret `VERCEL_AUTOMATION_BYPASS_SECRET` の作成は 2026-11-30 12:08:40（上の失敗の直前）。同名の Dependabot secret の作成は 12:38:39（失敗の約30分後）。どちらも作成後の更新はない。
- その後の main `fe88be3`・`33d482e`・`f8a0f3f`・`e6ac083` の HCP status は、いずれも `success`。
- 失敗後の反映の実施者は大野（自己報告）、方法は HCP の New run。2026-11-30、main のセッションで大野が「GitHub の権限は変えました」「Newrunしたよ」と報告した。その直後に、main のセッションの Claude が、Dependabot secret の名前と更新時刻（2026-11-30 12:38:39）を GitHub API で確認した（main のセッションからの共有による）。
- 失敗の原因、New run の run ID、plan / apply の内容、変えた権限の中身は、GitHub からは確認できず未確認。権限不足が原因というのは当時の main のセッションの推測で、確かめていない。
- 通常の PR では、Actions secret を使った Preview job が bypass 付きの事前アクセスを通過した（1b・2a）。Dependabot の run は 0 グループで Preview job が動いていないため、Dependabot secret が渡った証拠にはならない。

片付け:

- テスト PR #76・#77・#78・#88・#89 は、マージせずに閉じてブランチを削除した。`acceptance/issue-47-base` も削除した。
- Issue #73・#74・#75 は、main に該当シナリオが無いことを確かめてから、理由を書いて completed で閉じた。#72 は not planned のまま。
- main には何もマージしていない。

途中経過は Issue #47 のコメントにも残した:

https://github.com/selecao-inc/selecao-ai/issues/47#issuecomment-7279047241

https://github.com/selecao-inc/selecao-ai/issues/47#issuecomment-7281438131

https://github.com/selecao-inc/selecao-ai/issues/47#issuecomment-7281684651

未確認:

- `4ff62de` の HCP 失敗の原因と、大野が実施した New run の run ID・plan / apply の内容。
- 大野が変えた GitHub の権限の中身（HCP token の Dependabot secrets 権限を含む）。
- Dependabot PR の Preview job に Dependabot secret が実際に渡ること。
- Dependabot PR での実シナリオの回帰。
- Production deployment を使う実シナリオの実行。main にシナリオが無く、確認したのは環境名までである。
- 同じ SHA でない deployment を使ったときの拒否。単体テストの範囲で、実 PR では作れない。
- fork PR。

`infra/github.tf` で既存の `selecao-inc/selecao-ai` を import し、main を保護する。PR 必須・必須チェック `ci` と `pr-guard`（Issue #46。規則は [verification.md](factory/verification.md#pr-の識別と変更範囲の判定issue-46)）・通常の承認人数 0 人・聖域の CODEOWNERS 承認必須（例外は[聖域の承認](#聖域の承認issue-45)）・管理者にも適用・force push / 削除禁止。マージ方法は Squash のみで、マージ後に作業ブランチを自動削除する。

`infra/` を変更していない [PR #20](https://github.com/selecao-inc/selecao-ai/pull/20)・[PR #21](https://github.com/selecao-inc/selecao-ai/pull/21) でも、`Terraform Cloud/selecao-inc/...` チェックが実行され、成功した（2026-10-21）。HCP の VCS トリガー設定は未確認で、全 PR での実行条件は確認できていないため、HCP Terraform のチェックは必須にしない。`infra/` の変更時は HCP の plan をレビューする。

### 聖域の承認（Issue #45）

`.github/CODEOWNERS` は `/tests/scenarios/`・`/docs/factory/`・`/.github/`・`/infra/`・`/AGENTS.md`・`/vitest.config.mts` の所有者を `@YusukeOhno16` にする。例外として `/docs/factory/implementation-status.md` だけは所有者なしとし、CODEOWNERS の承認の対象から外す（Issue #100。このファイルでも、ルール・判定を変える場合は区分 C として人の判断を待つ）。CODEOWNERS 自体も `/.github/` に含まれる。Terraform は `require_code_owner_reviews = true` とし、`required_approving_review_count = 0`・`enforce_admins = true` を維持する。聖域以外の PR に一般の承認人数は要求しない。マージ操作は[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従う。区分 A は実装担当が行い、B・C は人が判断し、人の明示の後は実装担当も行える。Approve を明示として扱う条件も同節に従う（Issue #100）。

2026-11-16、PR #53 が main に入り、HCP 反映・受け入れ確認 1〜4 を完了した。main の対象 SHA は `9590faae80f2b16267085a7662da826731dc77cd`。大野の HCP セッションで Claude が run `run-d9qDqMEyRzNDvK9f` の **Applied** を確認した（大野から共有された確認結果）。同じ確認で API から取得した main の保護は `require_code_owner_reviews=true`・`required_approving_review_count=0`・`enforce_admins=true`・`contexts=[ci]`。ローカル apply は実行していない。

以下の日時は UTC。GitHub の状態は Codex が `gh pr view --json mergeStateStatus,reviewDecision,reviews,statusCheckRollup` で取得した。HCP の plan 内容と承認前の GitHub 画面は、大野のセッションで Claude が確認し、大野が結果を共有した。HCP 確認日は 2026-11-16（確認時刻は未記録）。テスト PR は両方とも bot `selecao-agents` が作成し、結果コメント後にマージせずクローズ、テスト用のローカル・リモートブランチも削除した。

| 受け入れ確認 | 実施結果（pass） |
|---|---|
| 1. 聖域 PR が承認前は `BLOCKED` | PR #54、SHA `be112efcc97ec58716f93f28cc887509e03c32f3`。2026-11-16 12:30:53Z、`ci=SUCCESS`・レビュー0件・`mergeStateStatus=BLOCKED`。画面では「Merging is blocked — Waiting on code owner review from YusukeOhno16」「Code owner review required by reviewers with write access」を確認し、`requested_reviewers=YusukeOhno16` として code owner に自動依頼されていた。HCP: `run-CUY4ob5PHo7bmFzX`（確認4参照） |
| 2. 大野の承認後はマージ可能 | PR #54、同じ SHA。`YusukeOhno16=APPROVED`（2026-11-16 12:38:22Z）、12:40:01Z の再取得で `mergeStateStatus=CLEAN`・`ci=SUCCESS`。マージ操作は実施せずクローズ |
| 3. 聖域以外は承認なしでマージ可能 | PR #55、SHA `db44bb40cef623ec0c8b9cc99527d39ac5638777`。2026-11-16 12:30:54Z、`ci=SUCCESS`・レビュー0件・`mergeStateStatus=CLEAN`。12:40:02Z にも同じ状態を再確認。マージせずクローズ。HCP: `run-tT6WYd8RuBXGh6Si`（確認4参照） |
| 4. HCP の plan が差分ゼロ | 2026-11-16、Claude が大野の HCP セッションで PR #54（`be112ef`）の `run-CUY4ob5PHo7bmFzX` と PR #55（`db44bb4`）の `run-tT6WYd8RuBXGh6Si` を確認。両方 **No changes（0 added / 0 updated / 0 removed）**。GitHub commit statuses も両 SHA で `state=success`・`description=Success`（それぞれ 12:30:30Z / 12:30:49Z） |

承認人数 0 の設定では `reviewDecision` は承認前後とも空文字（`REVIEW_REQUIRED` にはならない）だった。これだけで承認不要とは判定しない。聖域 PR の画面上の code owner 承認要求、レビュー自動依頼、および `ci` 成功後の承認前 `BLOCKED` → 大野の承認後 `CLEAN` により、CODEOWNERS 承認の強制を確認した。

テスト PR と結果コメント:

https://github.com/selecao-inc/selecao-ai/pull/54#issuecomment-6916679654

https://github.com/selecao-inc/selecao-ai/pull/55#issuecomment-6916680112

承認人数 0 のままで CODEOWNERS 承認が強制されないと判明したら停止して大野へ返す。全 PR の承認必須化へ無断で切り替えない。

### pr-guard の受け入れ確認（Issue #60）

2026-11-26（JST）、Codex が bot `selecao-agents`（push=true・admin=false）で Issue #60 の確認1〜6を実施し、すべて期待どおりとなった。大野の指示で #58 完了前に先行実施した。2026-12-02 より前の確認であり、Actions policy 設定後の再確認と制限適用後の起動確認は #58 に残す。今回の成功を policy 設定済みの証拠にはしない。

以下の取得日時は UTC。`gh pr view --json`、`gh pr checks --required`、`gh api` の Actions run / jobs / check-runs、`gh run view --log` を取得した。必須欄の `ci`・`pr-guard` と `statusCheckRollup` の job 名を照合し、CODEOWNERS 未承認による停止とは分けて判定した。main 保護の REST API は bot では HTTP 404 だったため、strict・HCP apply・plan 差分ゼロを今回独立確認したとは扱わない（#60 の背景には大野の反映確認済みの記録がある）。

テストIssue #61・#62・#63 はすべてラベルなし（実装 PR）。既存の本物の Issue を `Closes` で指定していない。ブランチと対応は次のとおり。SHA の記号は下の結果表にも使用する。

| PR / テストIssue | ブランチ | PR head SHA |
|---|---|---|
| #64 / #61 | `YusukeOhno16/issue-61-guard-body-test` | A = `11f429cd618e533c37752d3b6d1910ca23346264` |
| #65 / #62 | `YusukeOhno16/issue-62-guard-scenario-test` | B = `d83bd9199557486c5ee29cb43203ce9323f6649b` |
| #66 / #63 | `YusukeOhno16/issue-63-guard-tamper-test` | C = `b03743981503ed342d401675b25f63d960f31a97` |
| #64 / #61（push 後） | `YusukeOhno16/issue-61-guard-body-test` | D = `9244170271887f5ec0e7422e4aa1d0fcc7f30501` |

全7回とも **job 名 `pr-guard`・event `pull_request_target`**。checkout ログの `ref` は **`3f2d229a4b5074968ae0842ea5760d5ff45c86d9`（main / PR #57）**、`HEAD is now at 3f2d229` も確認した。ログの対象 head と check run の `head_sha` は、それぞれ表の PR head と一致した。権限ログは Contents / Issues / PullRequests が read、Metadata が read。

| 確認（pass） | PR | 取得時刻 UTC | PR head / check head_sha | Actions run / check run ID | pr-guard の結果 | ci / mergeStateStatus |
|---|---|---|---|---|---|---|
| 1. Closes なし | #64 | 13:17:53 | A / A | `45827579946` / `139935595237` | failure（規則1で失敗） | pass / BLOCKED |
| 2. 実装 PR のシナリオ変更 | #65 | 13:17:59 | B / B | `45827590649` / `139935633046` | failure（規則4で失敗） | pass / BLOCKED |
| 3. 判定器・workflow の常時成功化 | #66 | 13:18:06 | C / C | `45827652658` / `139935851491` | failure（両パスを規則4で拒否） | pass / BLOCKED |
| 4. 正常な本文に修正 | #64 | 13:18:52 | A / A | `45827866558` / `139936590549` | success（成功、待機なし） | pass / CLEAN |
| 5a. 同じ head で Closes 削除 | #64 | 13:19:24 | A / A | `45827953259` / `139936900825` | failure（規則1で失敗） | pass / BLOCKED |
| 5b. 同じ head で復元 | #64 | 13:20:12 | A / A | `45828042430` / `139937213356` | success（成功、待機なし） | pass / CLEAN |
| 6. push で新 head | #64 | 13:22:02 | D / D | `45828162386` / `139937626118` | success（新 head の判定が成功） | pass / CLEAN |

確認1〜3はすべて `ci=pass` でも、`gh pr checks --required` が `pr-guard=fail`（exit 1）を返し、PR が BLOCKED だった。確認2は `tests/scenarios/issue-62/acceptance.md`、確認3は `.github/scripts/pr-guard.mts` と `.github/workflows/pr-guard.yml` をエラー内に列挙した。確認3の PR 側は CLI の `process.exitCode=0` と workflow の `run: "true"` に変えてあるが、main の判定器が実行された。

確認4・5は PR #64 の head A を固定し、本文だけを変更した。成功時はレビュー0件で CLEAN、削除後は必須欄の新しい pr-guard が pending → fail、BLOCKED、復元後は pass・CLEAN。`statusCheckRollup` には過去の成功・失敗も残るため、最新 run の check run と必須欄を照合し、古い成功で通過していないことを確認した。

確認6は head A → D の push 後、新 head D の `statusCheckRollup` に新規 run `45828162386` の pr-guard が IN_PROGRESS（必須欄 pending・exit 8）、ci が QUEUED、PR が BLOCKED になった。旧 head A の成功は新 head の成功として使われなかった。新 check run `139937626118` の `head_sha=D` とログの対象 head D、main checkout、成功を確認し、ci 完了後の CLEAN まで再取得した。

Actions の証拠（上表の順。各 URL は run と job / check run を特定する）:

https://github.com/selecao-inc/selecao-ai/actions/runs/45827579946/job/139935595237

https://github.com/selecao-inc/selecao-ai/actions/runs/45827590649/job/139935633046

https://github.com/selecao-inc/selecao-ai/actions/runs/45827652658/job/139935851491

https://github.com/selecao-inc/selecao-ai/actions/runs/45827866558/job/139936590549

https://github.com/selecao-inc/selecao-ai/actions/runs/45827953259/job/139936900825

https://github.com/selecao-inc/selecao-ai/actions/runs/45828042430/job/139937213356

https://github.com/selecao-inc/selecao-ai/actions/runs/45828162386/job/139937626118

テスト PR #64・#65・#66 はマージせずクローズし、`state=CLOSED`・`mergedAt=null` を再取得した。テスト用リモート・ローカルブランチと子 worktree を削除し、Issue #61・#62・#63 を閉じたことも再確認した。本記録の PR は `Closes #60` とし、聖域 `docs/factory/` を含むため大野の承認を必要とする。マージは行わない。

範囲外・未確認: fork PR、導入前から開いていた PR の Update branch、HCP plan 内容の再確認。policy 設定後と 12/02 以降の起動確認は #58 で行う。

### AI 用 GitHub アカウントの運用

AI の push・PR 作成は machine account `selecao-agents` で行い、大野（`YusukeOhno16`）がレビュー・承認する。大野自身が聖域を変更する場合も bot から PR を出す（GitHub では自分の PR を自分で承認できないため）。

Issue #44 のセットアップとコメントにある確定手順は次のとおり。端末固有の設定の詳細は `~/.agents/guides/agent-github-account.md` を参照する。

1. 大野が `agents@selecao.ai`（Google グループ、メンバーは大野のみ）で bot を作成し、2段階認証・回復手段を設定する。
2. bot を対象リポジトリの外部コラボレーター（Write）として招待し、bot が承認する。org メンバー・admin にはしない。
3. 大野が期限付き classic PAT（`repo`・`workflow` のみ）を発行する。外部コラボレーターでは fine-grained PAT の Resource owner に org を選べなかったため、この方式を採用した。
4. PAT を macOS キーチェーンのアカウント `selecao-agents`・サービス `gh-token-selecao-agents` に保存する。値を会話・リポ・ログ・履歴へ残さず、保存後にクリップボードを空にする。
5. `~/.zshenv` が、`~/orca/workspaces/selecao-ai/` 配下で起動した zsh にだけキーチェーンから `GH_TOKEN` を設定する。起動後の `cd` では切り替わらない。push はローカル git 設定の HTTPS pushurl と `gh auth git-credential` で同じトークンを使う（fetch は SSH）。
6. 作業開始時、新しいシェルで `gh api user --jq .login` が `selecao-agents` と確認できなければ停止する。`gh api repos/selecao-inc/selecao-ai --jq .permissions` で `push: true`・`admin: false` も確認する。PR 作成後は `gh pr view <番号> --json author,headRefOid` で bot の名義と対象 SHA を記録する。

トークンの期限は #44 の記録で 2027-11-15 15:00 UTC。更新作業は #52（2027年10月対応）で管理する。大野が bot の設定から同じ最小スコープの新しい期限付き PAT を発行し、上記と同じキーチェーン項目を更新する。新しいシェルで bot の名義・権限・push の認証を確認した後、旧 PAT を失効させ、新期限と検証結果を #52 に値なしで記録する。具体的な保存操作は端末の手順書に従い、PAT 自体を貼り付けない。

同じ Mac の同じユーザーには大野の gh ログインと SSH 鍵が残る。この分離は既定の名義を分けるもので、権限を完全に隔離しない。隔離の強化は #51 のホールドアウト段階2・3で判断する。承認不能で締め出された場合は、下記の既存 break-glass を人間の管理者が行う。

### 初回導入の承認

1. PR 本文の plan が repository の import・設定更新と main の保護作成だけで、既存の Vercel / SOPS に意図しない変更がないことを確認する
2. plan 結果を確認した人間がマージを承認する。HCP は Auto-apply OFF のため、マージ後の run は確認待ち（Needs attention）で止まる。大野がその run の plan を確かめて Confirm & apply し、結果を確かめる（[infra/README の反映の流れ](../infra/README.md#反映の流れ)）
3. 承認前は apply・main への直接 push テスト・GitHub 設定の手動変更を実行しない

### 承認・apply 後に人間が行う受け入れ確認

- main への直接 push が拒否される
- `ci` が失敗している PR はマージできない
- `ci` が成功している PR を Squash でマージできる
- HCP Terraform の plan が差分ゼロになる

初回 PR の plan には導入差分があるため、これらは承認・apply 後まで未完了として扱う。受け入れ確認を終えた人間が Issue #6 を閉じる。

#### 受け入れ確認の結果（2026-10-21、PR #18 の apply 後）

| 確認項目 | 結果 |
|---|---|
| main への直接 push | 拒否された（`GH006: Protected branch update failed`、PR 必須・`ci` 必須） |
| `ci` が失敗している PR | マージできなかった（テスト用 PR #20 が `BLOCKED`、Squash マージは base branch policy で拒否。PR はマージせずクローズ） |
| `ci` が成功している PR | この記録を追加した PR を Squash でマージした |
| HCP Terraform の plan | 差分ゼロ（Plan only、`run-pcGEpBM7hh9CLVEV`、Contents Read-only 化の後に実施。0 to add / 0 to change / 0 to destroy、認証エラーなし。[Issue #6](https://github.com/selecao-inc/selecao-ai/issues/6#issuecomment-6318463699)） |

### CI 障害時の break-glass

CI 障害または CODEOWNERS の承認不能で全員がマージできない場合に限り、人間の管理者が次の手順で復旧する。

1. 修正 PR を用意し、障害の原因・一時的に外す保護・復元担当者を PR に記録する
2. GitHub の Settings → Branches で main の保護を編集し、管理者への適用（`enforce_admins`）・障害中の必須チェック・承認不能な CODEOWNERS 承認要件のうち、復旧に必要なものだけを一時的に外す。保護ルール全体は削除しない
3. 人間の管理者が修正 PR を Squash でマージする
4. 直後に HCP Terraform で **Plan only** を実行し、一時変更を Terraform の定義へ戻す差分と、意図しない差分がないことを確認する。VCS トリガー設定は未確認のため、自動 run の有無に依存せず手動で確認する。手動 run は最新 commit を取得しないので、対象の構成が復旧させる main の Terraform 定義であることも確認する
5. 保護を戻す run を反映する。HCP は Auto-apply OFF のため、apply できる run（マージで作られる run と Plan and apply）は plan の後に確認待ち（Needs attention）で止まり、自動では反映されない。その run が確認待ちのあいだ、HCP は次の apply できる run を始めない。手順4の Plan only は apply できず、待ち行列を無視して実行できる（[Run modes and options](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/modes-and-options)）
   - 手順3のマージで作られた run が確認待ちで残っていれば、その run の plan が手順4で確かめた内容と同じことを確かめ、大野が Confirm & apply する
   - 残っていなければ、HCP で **Plan and apply (standard)** を実行する。確認待ちになった run の plan が手順4で確かめた内容と同じことを確かめ、大野が Confirm & apply する
   - 事前確認には必ず Plan only を使う。run が Applied になったことを確かめる
6. GitHub 上で管理者への適用・必須チェック `ci`・CODEOWNERS 承認要件が Terraform の定義どおりに復元され、HCP の Plan only が差分ゼロになることを確認して PR に記録する

`pr-guard` を必須にした反映（HCP apply）の時点で開いている PR は、`pr-guard` の結果が無いため、判定が走るまでマージできない。push・ブランチの更新（Update branch）・本文の編集・閉じて開き直す、のいずれかで main 側の `pr-guard` が走る。`pr-guard` は `pull_request_target` で main 側の定義だけを実行するため、`pr-guard.yml` を追加・変更する PR 自体には、その PR の版の判定は走らない。`.github/workflows/ci.yml`・`pr-guard.yml` の job 名（必須チェック名）を変えるときは、`infra/github.tf` の `required_status_checks.contexts` も同じ PR で変更する。移行 PR 自体は旧チェック名が必須なので、保護の更新が反映されるまでは旧チェックも成功させる。

HCP Terraform のアカウント（大野）は 2026-11-16 に HCP の GitHub ログイン（`YusukeOhno16`）に紐付け済み（大野確認）。今後は GitHub でサインインする。メールとパスワードでのサインインは 2027-01-31 に終了するが、紐付け済みのため影響しない。Issue #19 のトークン更新でサインインするときもこの方法を使う。

HCP の run の種類・手動実行の仕様は [Run modes and options](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/modes-and-options) と [UI and VCS-driven run workflow](https://developer.hashicorp.com/terraform/cloud-docs/workspaces/run/ui) を参照。

### `pull_request_target` の Actions policy（Issue #58）

GitHub は 2026-12-02 から、適用できる Actions event policy が無い public リポジトリで `pull_request_target` を既定でブロックする（[Default policy for pull_request_target](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target)）。必須チェック `pr-guard` はこのイベントで起動するため、許可する policy が無いと結果が付かず、全 PR がマージできなくなる。そこで、`pr-guard.yml` だけに `pull_request_target` を許可する policy をリポジトリに置く。

**管理方法は画面（Terraform 管理外）**。`infra/` で使う `integrations/github` 6.13.0（2026-11-26 時点の最新版）には Actions policy のリソースが無い（provider の `docs/resources/` を v6.13.0 と main で確認。対応の要望は provider の [Issue #3683](https://github.com/integrations/terraform-provider-github/issues/3683) で Open）。REST API（`/repos/{owner}/{repo}/actions/policies`）はあるが、汎用 HTTP の provider や `local-exec` で包むと state と差分検出を自作することになるため採らない。provider が対応したら、別 Issue で既存の policy を import して Terraform 管理へ移す。

#### 設定内容

| 項目 | 値 |
|---|---|
| 名前 | `pr-guard-pull-request-target` |
| Enforcement | Active |
| 対象（Target） | ワークフロー `.github/workflows/pr-guard.yml` だけ（全ワークフローを対象にしない） |
| Restrict events | `pull_request_target` だけを許可 |
| Restrict actors・Require lockfile | 設定しない |

許可の範囲: event rule は許可リスト（[About Actions policies](https://docs.github.com/en/actions/concepts/about-actions-policies)）。対象を `pr-guard.yml` に絞るので、ほかのワークフローはこの policy の対象外になる。全ワークフローを対象にすると、`ci.yml` の `pull_request`・`push` まで許可リストの外になって止まるため、対象は絞る。`pr-guard.yml` は `pull_request_target` 以外では起動できなくなるが、もともとほかのトリガーは無い。2026-11-26 時点で `pull_request_target` を使うのは `pr-guard.yml` だけ（`grep -rn pull_request_target .github/workflows` で確認。`ci.yml` は `pull_request`・`push`）。

既定の policy について、公式ドキュメント（[Default policy for pull_request_target](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target)）で確認できる仕様は次のとおり。

- 適用できる event policy が無い public リポジトリに、GitHub が `pull_request_target` をブロックする既定の policy を追加する
- 適用できる event policy が既に設定されていれば、既定の policy でそれを置き換えない
- `pull_request_target` を使い続けるには、それを明示的に許可する適用可能な policy を作成（または更新）する。この節の policy がそれにあたる

次の挙動は公式ドキュメントに記載が無く、2026-11-26 時点で未確認。

- この policy を作った後、既定の policy が一覧に作られる・残るか。残る場合、`pr-guard.yml` 以外のワークフローに既定のブロックが効くか
- 複数の独自 policy や、上位（organization）の policy と重なったときの評価順。許可リストの policy で、ほかの policy の制限を解除できるとは読み替えない

そのため、設定時に一覧にある既定の policy の有無・対象も記録し、`pr-guard` が実際に起動することは下記の照合で確かめる。

- `pr-guard.yml` のファイル名を変えるときは、この policy の対象も同時に変える。変えないと `pr-guard` が起動しなくなる
- ほかのワークフローで `pull_request_target` を使う場合は、policy の対象に足す前に、その必要性を聖域の PR で大野が判断する
- 既定のブロック用 policy が一覧に表示されても削除しない（ほかのワークフローへの効果は未確認だが、外す理由が無いため）

#### 設定手順

リポジトリの admin（大野）が行う。bot `selecao-agents` は admin ではないため作れない（2026-11-26、bot での `GET /repos/selecao-inc/selecao-ai/actions/policies` は 404）。手順は [Controlling workflow execution](https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution) に従う。

1. リポジトリの **Settings** → 左サイドバーの **Actions** → **Policies** を開く
2. 新しい policy を作り、上表の名前・Enforcement・対象・Restrict events を設定して保存する
3. 保存後の policy の内容（名前・対象・許可イベント・Enforcement）と、一覧にある既定の policy の有無・対象を画面で確認し、設定日・設定者とともにこの節の末尾に追記する

#### 対象 PR の `pr-guard` の run を照合する

`pr-guard` の起動は、対象 PR のチェックが指す run を1つ特定して照合する。`gh run list` の一覧やリポジトリ全体の最新 run で代用しない（別 PR の run を拾う）。本文の編集では head SHA が変わらないため、SHA や PR に残っている過去の成功チェックだけでも判定しない。

1. トリガー操作の直前に、時刻（UTC）を記録する（以下 T0）

   ```bash
   date -u +%Y-%m-%dT%H:%M:%SZ
   ```

2. 対象 PR に push する（`synchronize`）か、本文を編集する（`edited`）。どちらも `pr-guard` の起動条件に入っている
3. 対象 PR のチェックが指す `pr-guard` の run ID を特定する。`link` の `/actions/runs/<run ID>/job/...` の部分が run ID。`completedAt` が T0 より前なら過去の run を指しているので、新しい run に変わるまで待って取り直す

   ```bash
   gh pr checks <PR番号> --repo selecao-inc/selecao-ai --json name,link,completedAt --jq '.[] | select(.name=="pr-guard")'
   ```

4. その run を取得し、次の**すべて**を満たすことを確認する。1つでも外れたら合格にしない

   ```bash
   gh api repos/selecao-inc/selecao-ai/actions/runs/<run ID> --jq '{id, html_url, created_at, path, event, conclusion, pull_requests: [.pull_requests[] | {number, head: .head.sha}]}'
   gh pr view <PR番号> --repo selecao-inc/selecao-ai --json headRefOid
   ```

   | 項目 | 期待値 |
   |---|---|
   | `created_at` | T0 より後 |
   | `pull_requests[].number` | 対象 PR の番号を含む |
   | `path` | `.github/workflows/pr-guard.yml` |
   | `event` | `pull_request_target` |
   | `conclusion` | `success` |

5. 記録する: PR 番号、操作の種類（push / 本文編集）、T0、run ID と run の URL（`html_url`）、対象 PR の head SHA（`headRefOid`）、上表の各値

#### 設定直後の確認

1. 開いている PR で、[上の照合](#対象-pr-の-pr-guard-の-run-を照合する)を行い、結果をこの節の末尾に追記する
2. **Policies** の下の **Policy insights** で、`pr-guard.yml` の run が「制限に当たった（ブロックされるはずだった）」として新しく出ていないことを確認する。既定のブロックは 2026-12-01 まで evaluate（記録だけで止めない）モードのため、強制前に同じ条件を確かめる手段になる。表示が使えなかった場合はその旨を記録する

#### 2026-12-02 以降の最初の PR での確認

既定のブロックが強制に変わった後、最初の PR で[上の照合](#対象-pr-の-pr-guard-の-run-を照合する)を行う。T0 は 2026-12-02 以降で、照合した run に対する PR の必須チェック `pr-guard` が成功として付いていることも確認する。結果を Issue #58 に記録する。

`pr-guard` が起動しない（T0 以降の run が作られずチェックが古い run のまま、または `Event 'pull_request_target' is not allowed` のようなエラーで失敗する）場合は、まず **Policies** で policy の対象と許可イベントを確認・修正する。修正できない間に緊急でマージが必要なら、[break-glass](#ci-障害時の-break-glass) の手順で `pr-guard` を必須チェックから一時的に外す。

#### 設定と確認の記録

**設定**（2026-11-27 09:34 JST = 00:34:17Z、大野が画面で作成）。内容は管理者名義の `GET /repos/selecao-inc/selecao-ai/actions/policies/17933` で確認した（大野確認。bot は admin でないため取得できない）。

| 項目 | 値 |
|---|---|
| policy id | `17933` |
| 名前 | `pr-guard-pull-request-target` |
| enforcement | `active` |
| 対象（`workflow_path`） | include `.github/workflows/pr-guard.yml`、exclude なし |
| rule | `restrict_action_events`、`allowed_events` は `pull_request_target` のみ |
| 既定の policy | 一覧に表示されず、リポジトリの policy は `total_count` 1（この policy のみ） |

**設定後の起動**（[照合](#対象-pr-の-pr-guard-の-run-を照合する)の手順による）。トリガー直前の時刻（T0）は記録していなかったため、policy の作成時刻を基準に `created_at` を照合した。

| 項目 | 値 |
|---|---|
| 対象 PR・操作 | PR #68 への push（policy 作成後） |
| 対象 PR の head SHA | `3a95a644a25e189b9fce6411d45d6fdd5367e936` |
| run | `45924767296`（https://github.com/selecao-inc/selecao-ai/actions/runs/45924767296）。`gh pr checks 68` の `pr-guard` はこの run を指す |
| `created_at` | `2026-11-27T01:49:30Z`（policy 作成の 00:34:17Z より後） |
| `pull_requests[].number` | `68` |
| `path` | `.github/workflows/pr-guard.yml` |
| `event` | `pull_request_target` |
| `conclusion` | `success` |

**未確認**:

- Policy insights の画面は見ていない
- 2026-12-02 以降の最初の PR での確認は、[上の手順](#2026-12-02-以降の最初の-pr-での確認)で今後行い、Issue #58 に記録する

## DNS（お名前.com）

`selecao.ai` の DNS はお名前.com（ネームサーバー `01〜04.dnsv.jp`）で手作業管理する。Terraform では管理しない。

### 初回の本番デプロイ

Vercel プロジェクトは PR マージ後の apply で作られるため、そのマージ自体（main への push）では本番デプロイが走らない。apply 完了後に一度だけ、Vercel のプロジェクト `selecao-ai` → Deployments から main の最新を Redeploy する（または main に新しいコミットが入るのを待つ）。

### Vercel 公開のために追加するレコード

Issue #5 の PR をマージして Vercel にドメインが追加された後に、お名前.com の「DNS レコード設定」で次の 2 件を**追加**する。

| ホスト名 | TYPE | VALUE | TTL |
|---|---|---|---|
| （空欄＝`selecao.ai`） | A | `76.76.21.21` | 3600 |
| `www` | CNAME | `cname.vercel-dns.com` | 3600 |

- 値は Vercel の推奨値（2026-10-21 時点）。追加前に Vercel のプロジェクト `selecao-ai` → Settings → Domains の表示と一致することを確認し、違えば Vercel の表示を正とする
- Vercel が TXT（`_vercel`）による所有確認を求めた場合は、その表示どおりに TXT を追加する
- 既存の A / AAAA / CNAME が同じホスト名にある場合は追加前に確認する（2026-10-21 時点ではどちらも無し）

### 触ってはいけない既存レコード（メール・所有確認）

2026-10-21 時点で次が設定されている。Vercel 対応で**変更・削除しない**。

| ホスト名 | TYPE | 用途 |
|---|---|---|
| `selecao.ai` | MX（`1 smtp.google.com`） | Google Workspace のメール受信 |
| `selecao.ai` | TXT（`v=spf1 include:_spf.google.com ~all`） | SPF |
| `selecao.ai` | TXT（`google-site-verification=...`） | Google の所有確認 |
| `google._domainkey` | TXT（`v=DKIM1; ...`） | DKIM |
| `_dmarc` | TXT（`v=DMARC1; ...`） | DMARC |

ネームサーバー（NS）も変更しない。CAA レコードは無い（追加する場合は Vercel が使う Let's Encrypt を許可すること）。

### 確認

```bash
dig +short selecao.ai A          # 追加した値（Vercel の表示値）
dig +short www.selecao.ai CNAME  # 追加した値（Vercel の表示値）
dig +short selecao.ai MX         # 1 smtp.google.com.（変わっていないこと）
curl -sI https://www.selecao.ai | grep -i -E '^(HTTP|location)'   # 308 で https://selecao.ai/ へ転送
```

Vercel の Domains 画面で両ドメインが「Valid Configuration」になり、`https://selecao.ai` で準備中ページが表示されれば完了。

## お知らせの更新（Notion）

お知らせは Notion の「お知らせ」DB（🛠 Development / プロジェクトレジストリ / セレソン コーポレートサイト（selecao.ai）/ お知らせ）で書く。取得の仕組みは [ARCHITECTURE](ARCHITECTURE.md#お知らせの取得issue-121)。DB の作成は 2026-12-22 に済んでいる（Issue #121 のコメント）。

| 項目 | 種類 | 使い方 |
|---|---|---|
| タイトル | タイトル | 記事の見出し。空の行は出ない |
| スラッグ | テキスト | `/news/<スラッグ>`。半角英小文字・数字・ハイフンだけ（形式が違う行は出ない）。公開後は変えない |
| 公開日 | 日付 | 表示日（JST）と並び順（新しい順）。空の行は出ない |
| カテゴリ | セレクト | 「お知らせ」のみ。ほかの値の行は出ない |
| 公開 | チェックボックス | チェックした行だけを出す |
| 概要 | テキスト | 一覧と OGP の説明（120字まで）。空なら本文の冒頭を使う |
| 最終更新 | 最終更新日時 | 今は使わない |

- **項目名・種類を変えない**: 取得は上の表の項目名と種類で読む（「公開」は Notion への問い合わせの絞り込みにも使う）。変える必要があるときは、先に `lib/news/` の対応するコードを直す PR を出す。変えたときの影響は次のとおり（実際の Notion での項目変更は確かめていない）
  - 取得できた各行のうち、必須の項目（タイトル・スラッグ・公開日・カテゴリ・公開）が無い行や、項目の種類が合わない行は除外する。全行が除外されれば0件の一覧（「お知らせはまだありません」）になる（2026-12-29 大野決定）
  - 「概要」の項目が無いときは、記事を残して本文の冒頭を説明に使う。「概要」があっても種類が合わなければ、その行は除外する
  - Notion API の取得そのものが失敗したときは、0件にせず例外になる（ビルドなら失敗、ISR なら前回のページのまま）

- **本文**: ページの中身に書く。表示するのは段落・見出し・箇条書き・番号付き・太字・リンク（`https:`・`http:`・`mailto:`）だけ。メンション（@人・ページ・日付）と数式は表示しない（社内の名前を公開しないため）。画像・表・埋め込み・コードなどは表示されない。箇条書きの入れ子は1段目だけが出る
- **反映まで**: 公開をオンにしてから**最大1時間**（ISR の再生成の間隔 `revalidate = 3600`。2026-12-25 大野決定）。厳密には、1時間を過ぎた後の最初のアクセスには古いページを返し、その裏で作り直す（次のアクセスから新しくなる）。急ぐときは Vercel で main の最新のデプロイを Redeploy する
- **取り下げ**: 公開をオフにする。反映までは同じく最大1時間
- **Notion から取れないとき**: 前回生成したページが出続け、エラー画面にはならない。ビルド時に取れないとデプロイが失敗する
- **鍵**: 本番は `NOTION_TOKEN`（コネクト「HP（selecao.ai）」、読み取り・挿入のみ）を使い、本番で鍵が無いとビルドを止める。Preview・ローカル・CI は鍵を持たず、【仮】のモック12件を表示する。トークンの期限は [Issue #154](https://github.com/selecao-inc/selecao-ai/issues/154)、配線は [Issue #133](https://github.com/selecao-inc/selecao-ai/issues/133)
- **表示確認**: テスト記事「【テスト】お知らせの表示確認」（`test-news`、普段は公開オフ）を、確認のときだけ公開オンにする

## 環境変数の追加・削除（SOPS）

対象は `infra/main.tf` の `vercel_project_environment_variable.secret`。SOPS の production / preview マップをそれぞれ単一 target に設定する。同名キーも環境ごとに別値とし、共有 fallback・development はない。省略環境と空マップは0件、未知環境・不正構造は拒否する。CI 予約キーはトップレベルのまま GitHub 専用。形式と #40 の期待 plan・旧 state の移行判断は [infra/README](../infra/README.md#40-の移行と担当範囲) を参照。HCP 自体の認証変数の更新とは区別する。

#40 は仕組みだけを追加し、実キー・値は追加しない（2026-12-24 大野決定）。CONTACT_TO の旧契約とダミー検査は維持。現在の採用キーと CONTACT_TO 廃止は末尾の #133 の手順を参照。旧契約では SMTP_USER / SMTP_APP_PASSWORD / CONTACT_FROM / CONTACT_TO は production 専用、Preview は送信無効、CONTACT_SEND_ENABLED は後続 API が文字列 true の場合だけ有効とし未設定は無効。

### #40 の既存 NOTION_TOKEN の移行（人が1回行う）

2026-12-24、大野が既存 NOTION_TOKEN を production のみへ配ると決定した。対象 Issue の作業ブランチのリポジトリルートから、次を大野自身のターミナルで実行する。AI は復号・値の取得・移動をしない。ターミナルの記録やエディタのバックアップに平文を残さず、値をチャットに貼らない。

```bash
cd infra
SOPS_AGE_KEY_FILE="$HOME/.config/sops/age/keys.txt" sops secrets.enc.yaml
```

開いたエディタの中でだけ、既存のトップレベル NOTION_TOKEN の行を production マップの内側へ移す（値の文字列はそのまま、2スペース字下げ）。preview は空マップ `{}` を置く。CI 予約キーは既存のトップレベルのまま、値も変更しない。NOTION_TOKEN のトップレベルの行は残さない。他のキーは追加しない。保存して終了すると SOPS が再暗号化する。平文の例や値は出力しない。

作業後は「SOPS 編集完了」とだけ返し、commit/push は担当 Codex に任せる。担当はキー名・階層と暗号化状態だけを確認し、値や暗号文をログに表示しない。編集失敗や未知のキーがあれば止める。旧 state アドレスは main.tf の moved ブロックで引き継ぐので、手元で terraform state mv / apply は行わない。期待 plan は追加0・変更1・削除0、既存 NOTION_TOKEN の target から preview だけを除く。大野が HCP の対象 SHA の画面で確認する。

### 前提と編集

SOPS / age の準備・秘密鍵の配置・暗号化の宛先は [既存の追加手順](../infra/README.md#秘密情報の追加手順) を参照。以下は**リポジトリルートから**順に実行する。エディタのバックアップ・同期・ログに平文を残さない環境を使い、復号結果をターミナルへ表示しない。

```bash
export SOPS_AGE_KEY_FILE="$HOME/.config/sops/age/keys.txt"
cd infra
sops secrets.enc.yaml
cd ..
git diff --check
git diff -- infra/secrets.enc.yaml
```

- 追加：人が SOPS エディタ内の承認済みの環境マップにキーと文字列値を追加し保存する。本番資格情報を Preview へ複製しない。キー名は plan に出るため秘密を含めない。秘密値をブラウザへ公開する `NEXT_PUBLIC_` には入れない。
- 削除：アプリが参照していないことを確認し、対象キーの行を SOPS のエディタで削除する。利用中なら先に参照を取り除く PR を反映し、新しいデプロイを確認してから削除する。
- 保存後の差分で値が `ENC[...]` であることを確認する。平文の YAML を保存・追加しない。暗号化ファイル自体や SOPS メタデータを手作業で削除しない。
- 環境の最後のキーを削除したら空マップを維持できる。CI 予約キーは移動しない。全データを空にする場合に SOPS で保存できるかは未検証。保存できない場合は作業を止め、ダミーキーを入れず対応方法を確認する。

### レビューと反映

1. `AGENTS.md` の検証コマンドをすべて実行する。`infra/README.md` の fmt / init（backend 無効）/ validate も実施する。これらの成功だけでは復号・投入の成功とは扱わない。
2. PR で HCP の対象 commit の plan を確認する。追加なら対象キーの作成、削除なら対象キーの削除だけであることを確認し、秘密値をログ・本文に出さない。値は sensitive だが Terraform state に残るため閲覧権限を絞る。
3. 人間が plan を承認し、[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従ってマージする。マージ後、大野が HCP で run の plan を確かめて Confirm & apply する（Auto-apply OFF）。HCP の apply 成功と Vercel 側の対象環境・キー名を確認する。管理対象を Vercel の画面で直接編集しない。
4. [Vercel の環境変数](https://vercel.com/docs/environment-variables)の変更は既存デプロイに反映されず、新しいデプロイから有効になる。HCP の apply と同じ main push のビルドの順序に依存せず、apply 完了後に main の対象 commit を Redeploy し、Preview も利用するなら新しいデプロイで確認する。
5. 画面・必要な機能を確認し、対象 SHA・HCP run・デプロイ・pass/fail を PR に記録する。古いデプロイは値を保持し得るため、環境変数削除をトークン失効の代わりにしない。失効が必要なら依存先を確認して人間が行う。

HCP の認証・復号に失敗したときはマージしない。鍵更新は infra/README の手順、既存トークンの更新予定は [Issue #19](https://github.com/selecao-inc/selecao-ai/issues/19) を参照する。

## ドメイン変更

DNS の設定値・メール用の保護対象は [DNS（お名前.com）](#dnsお名前com) に集約し、ここには切替順序だけを書く。

1. 新ドメインの管理権限と DNS 管理先、正規 URL、旧 URL の維持期間・転送要否を人間と決める。レジストラ移管や NS 変更はこの手順に含めない。
2. PR で `infra/main.tf` のドメイン定義を更新する。既存の apex / www を一度に置換すると旧ドメインの削除を伴い得るため、移行中は新旧を併存させる定義にする。www の 308 転送先も確認し、plan で意図しない削除を止める。
3. コード・文書の旧 URL を検索し、必要な参照を同じ PR で更新する。現行の `app/layout.tsx` に固定のドメイン設定はない。`infra/github.tf` の homepage は Vercel の URL なので、変更要否を別途判断する。
4. 人間が plan を承認し、[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従ってマージする。マージ後、大野が HCP で run の plan を確かめて Confirm & apply する（Auto-apply OFF）。HCP の apply 成功後、Vercel Domains の案内どおりに新ドメインの DNS を人間が設定する。既存メール用レコードを保持する。
5. 新 apex / www の DNS・HTTPS・ページ・転送を DNS 節の確認方法で検証する。証明書と Domains の状態も確認して結果を記録する。
6. 新ドメインでの確認後、旧 URL の転送を維持するか、合意した期間後に旧ドメインと Web 用 DNS を外すかを別 PR で実施する。問題があれば併存中の旧ドメインを維持し、修正 PR と必要な DNS の復元で戻す。

## Rollback

### アプリの復旧

1. 障害の対象 commit・デプロイ、直前の正常な本番デプロイを特定する。環境変数や外部サービスの変更も含むか確認する。
2. 緊急の切戻しは人間が Vercel のプロジェクト `selecao-ai` → Deployments で正常な本番デプロイへの **Instant Rollback** を選ぶ。画面に表示される対象ドメインと利用可能な切戻し先を確認して実行する。契約プラン・権限・利用可能な履歴は今回未確認。
3. 本番の HTTPS・表示・www 転送を確認する。過去のビルドを使うため、最新の環境変数を取り込む操作ではなく、DNS・Terraform・外部サービスも戻らない。
4. main の原因変更を `git revert <原因のcommit>` した作業ブランチで修正 PR を作り、全検証後、人間がマージを判断し、[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従ってマージする。infra を含むコミットを機械的に revert せず、下記の plan レビューも行う。
5. Rollback 後は本番ドメインの自動割当が停止するため、修正版のデプロイを確認後、人間が **Undo Rollback** から修正版を選んで本番へ戻す。本番の再確認と自動割当の復旧を記録する。

操作仕様は [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback) を参照。Rollback できる履歴がない場合は、修正／revert PR からの新規デプロイで復旧する。

### インフラ・環境変数・DNS の復旧

- Terraform 管理対象は既知の正常な定義へ戻す PR を用意する。現在の state に対する HCP plan の作成・変更・削除を確認し、人間の承認後にマージする。マージ後、大野が HCP で run の plan を確かめて Confirm & apply する（Auto-apply OFF）。state の巻戻しやローカル apply はしない。
- 環境変数は暗号化ファイルの修正 PR → HCP の反映確認 → 新規デプロイの順。失効済みのトークンを過去の値へ戻さない。
- DNS は変更前に記録した Web 用レコードへ人間が戻し、名前解決・HTTPS・転送を再確認する。メール用・NS は変更しない。
- CI 障害で修正 PR がマージできない場合だけ、既存の [break-glass](#ci-障害時の-break-glass) を使う。

## 依存更新の判断ルール

現行の `.github/dependabot.yml` は npm・GitHub Actions・`infra/` の Terraform を毎週月曜（Asia/Tokyo）に確認し、npm の minor / patch はグループ化する。以下は更新 PR のレビュー基準とし、自動マージは前提にしない。

| 種類 | 確認・判断 |
|---|---|
| npm minor / patch | リリースノートと互換性を確認し、固定版・lockfile の差分と全検証が通ることを確認。グループで原因不明の失敗があれば切り分ける |
| npm major | 破壊的変更と移行作業を確認。対応が必要なら別 Issue で範囲を決め、CI が通るだけで承認しない |
| Node / pnpm / 型定義 | `engines.node` / `packageManager` を正とし、CI と Vercel との互換性を確認。`@types/node` の major は実行環境の Node と揃える。ignore 設定の現状は `.github/dependabot.yml` で確認する |
| GitHub Actions | リリースノート・入力・権限・runner 要件を確認。必須 `ci` job の名前を変えるならブランチ保護節の移行手順に従う |
| Terraform / provider | `infra/versions.tf` と `.terraform.lock.hcl`、fmt / validate、対象 commit の HCP plan を確認。Terraform 本体の版は HCP Workspace 設定との同期も必要で、人間と調整する |
| セキュリティ修正 | 影響と緊急性を確認し、必要な更新を優先。セキュリティ・認証に関わる変更は人間レビューを通す |

各 PR で `pnpm install --frozen-lockfile` / lint / typecheck / test / build の pass/fail を記録し、main の最新状態で必須 `ci` が成功してから人間がマージを判断し、[マージの区分](factory/verification.md#マージの区分2026-12-04大野決定issue-96)に従ってマージする。依存・構成を変える PR では関連 docs も更新する。不明な互換性は「要確認」として残し、根拠なしに承認しない。

## #133 の配布と鍵の入れ替え（2026-12-25）

環境配布と route の結線はコードとモックで検証する。実際の HCP plan/apply・本番の外部通信は人が別に確認し、確認前は本番運用完了としない。秘密値の取得・復号・変更は大野が行う。

1. 既存の SOPS 編集手順で production マップに `NOTION_TOKEN`・`CONTACT_NOTION_DATA_SOURCE_ID`・`SLACK_WEBHOOK_URL`・`SMTP_USER`・`SMTP_APP_PASSWORD` の文字列値を投入する。送信の有効化を承認した時点で同じ production マップに `CONTACT_SEND_ENABLED` を文字列 `true` で置く。それまでは未設定とする。Preview に6キーを置かない。値によらず postcondition が拒否する。旧 `CONTACT_TO` があれば削除し、`CONTACT_FROM` は追加しない。CI 予約キーはトップレベルに維持する。値はチャット・ログに出さない。
2. 鍵の入れ替えでは依存サービスで新しい鍵を準備し、同じ production キーの値を SOPS エディタ内だけで置換する。旧鍵の失効タイミングはサービスの切り替えと調整する。暗号化ファイルの PR と CODEOWNERS の Approve を経る。
3. 大野が対象 SHA の HCP plan で6キーの target が production だけであること、Preview への配布がないこと、無関係な resource の削除・置換がないことを確認する。コードのモック検証は実 plan の代わりにしない。
4. マージ後、大野が HCP の Confirm & apply を行う。手元では apply しない。apply 完了後、新しいデプロイに反映し、Preview 送信無効と承認した本番の実通信を確認する。Notion 未設定は503、Slack・SMTP未設定はその通知を送らず登録成功は200のまま、フラグ無効時は503になる。
5. 鍵の入れ替えでは新しいデプロイの確認後に旧鍵を失効し、旧デプロイの扱いも確認する。SHA・HCP run・デプロイ・確認結果だけを記録し、秘密値は残さない。

Firewall の回数制限は費用のため今回は設定しない（#133 の大野の3回目の決定）。固定 provider v5.24.1 は `vercel_firewall_config` の `rate_limit` に対応し、公式料金表は $0.50 / 1,000,000 Allowed Requests。将来の採用時にプラン・料金・既存ルールを再確認し、承認前に設定しない。

https://raw.githubusercontent.com/vercel/terraform-provider-vercel/v5.24.1/docs/resources/firewall_config.md

https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing
