# 合格の証拠・シナリオ保護・危険度

[設計書の入口](README.md) ｜ [工程と役割](workflow.md) ｜ [実装状況と後続課題](implementation-status.md)

この文書は目標とする設計で、強制手段は未実装を含む。現状は [実装状況](implementation-status.md#現在の実装状況) を参照する。

## 合格判定に必要な証拠

検証役は Issue の合格条件・計画・対象差分を入力とし、実装役の自己申告だけでなく CI の記録または再実行の出力を確認する。証拠には次を残す。

- 対象の head commit SHA。
- 実行したコマンド、exit code、出力・ログへの参照。
- 実行したシナリオ・テストの対象と件数、期待する対象との対応。
- 合格条件ごとの判定と、人の確認が必要な項目の確認記録。

exit 0 や CI 通過だけで仕様を満たしたとは判定しない。合格シナリオとレビューの証拠も確認し、必要な検査が 0 件・対象外・未実行なら未確認とする。未確認が残る間は合格扱いでマージへ進めない。

head が変わったら変更後の版で証拠を取り直す。レビューの再実施範囲は工場長が差分と影響から判断し、理由を記録する。

## 3. 合格シナリオの守り方

合格条件の文章は Issue に書いて実装役にも見せ、実行するシナリオは `tests/scenarios/` に置く。隠すことではなく変更権限の分離で、次の無断変更を防ぐ。

- シナリオ本文。
- 実行対象・実行条件。実行設定やヘルパーでシナリオを除外する経路も含む。
- 比較処理と期待値の生成元。期待値を緩める経路も含む。

これだけで期待値の妥当性や不具合の検出力が保証されるわけではない。

### 追加・変更の手順と強制

1. シナリオの追加・変更は実装と別の Issue・worktree・PR にし、実装 Issue に依存先を記録する。
2. CODEOWNERS とブランチ保護を組み合わせて人の承認を必須にし、実装より先にマージする。CODEOWNERS を置くだけで強制済みとは扱わない。
3. 実装 PR が `tests/scenarios/` に触れたら CI を失敗させ、必須チェックでマージを止める（[次節](#pr-の識別と変更範囲の判定issue-46)）。
4. 実装中に修正が必要になった場合も、合格条件との整合を人に確認し、別 Issue・PR で変更する。

これにより「1 Issue = 1 PR」を維持する。実装前のシナリオで main の必須 `ci` を壊さず、実装 PR で必要なシナリオを必ず実行する方式と保護の整備を、工場に製品を流す前提とする。

3 の強制は、次節の必須チェック `pr-guard` で行う（Issue #46）。シナリオの実行は #47 で扱う。GitHub 上の作成主体（bot `selecao-agents`）と人の承認主体（大野）の分離は [RUNBOOK](../RUNBOOK.md#ai-用-github-アカウントの運用) を参照する。

### PR の識別と変更範囲の判定（Issue #46）

必須チェック `pr-guard`（[ワークフロー](../../.github/workflows/pr-guard.yml)・[判定スクリプト](../../.github/scripts/pr-guard.mts)・[単体テスト](../../tests/pr-guard.test.ts)）が、PR の作成・本文の編集・push・再オープンのたびに次を判定する。失敗したときは、反した規則の番号（`[規則1]` など）と理由をエラーとして出す。

1. PR 本文で閉じる Issue の指定がちょうど1つ。`Closes` に加え、GitHub が Issue を閉じる他のキーワード（`Fixes`・`Resolves` など）も数える。別リポジトリの Issue は指定できない
2. ブランチ名に `issue-<同じ番号>-` が含まれる（例: `YusukeOhno16/issue-41-content-loader`）
3. その番号の Issue を GitHub API で取得でき、PR ではなく、開いている
4. Issue のラベルで PR の種類を決め、変更してよい範囲を判定する（下表）。`scenario` と `factory` の両方が付いていたら失敗させる

Dependabot（作成者 `dependabot[bot]`）の PR は判定の対象外として成功にする。

#### ラベルの意味

| ラベル | 意味 | 付けた Issue の PR |
|---|---|---|
| `scenario` | 合格シナリオを追加・変更する Issue。本文に `シナリオ対象: #<実装 Issue の番号>` をちょうど1つ書く | シナリオ PR |
| `factory` | ソフトウェアファクトリーの仕組み（CI・保護・運用）を変える Issue | 工場の仕組みの PR |
| どちらも無い | 製品の実装 Issue | 実装 PR |

#### 判定に影響するファイルの対応表

| パス | 役割 | 実装 PR | シナリオ PR | 工場の仕組みの PR |
|---|---|---|---|---|
| `tests/scenarios/issue-<M>/` | 実装 Issue #M の合格シナリオ | 変更できない | `シナリオ対象: #M` の `issue-M/` だけ変更できる | 変更できない |
| `tests/scenarios/` のそのほか | シナリオ共通の部品・設定 | 変更できない | 変更できない | 変更できる |
| `.github/workflows/` | CI の定義（`pr-guard`・`ci` を含む） | 変更できない | 変更できない | 変更できる |
| `.github/scripts/` | CI から実行する判定スクリプト（`pr-guard.mts`） | 変更できない | 変更できない | 変更できる |
| `vitest.config.mts` | 通常テストとシナリオの分離 | 変更できない | 変更できない | 変更できる |
| 上記以外 | ― | `pr-guard` では制限しない | 同左 | 同左 |

#### 判定器を PR から書き換えられない仕組み

`pr-guard` は `pull_request_target` で起動し、main（PR の向き先）側のワークフローとスクリプトだけを実行する。PR のコード（head）は checkout も実行もせず、PR の本文・ブランチ名・変更ファイルは GitHub API から読む。権限は読み取り（contents・issues・pull-requests）だけで、secrets は使わない。そのため、実装 PR に判定器（`.github/scripts/`）やワークフロー（`.github/workflows/`）を「常に合格」へ書き換える変更を混ぜても、その PR は main 側の判定器で判定され、規則4で失敗する。判定器の変更が効くのは、factory の PR として大野の承認を得て main に入った後の PR からになる。

変更ファイルの一覧は GitHub API の上限（3,000 件）で打ち切られるため、PR 情報の変更ファイル数と取得した件数が合わなければ、未検査のファイルが残るとして失敗させる。

上記以外のパスでも、聖域（[4. 危険度と承認](#4-危険度と承認)）は、同節の `implementation-status.md` の例外を除き CODEOWNERS の承認が必要。シナリオ実行の設定（#47 で追加するもの）を対応表に足す場合は、#47 で同じ表を更新する。

#### この判定の限界

ラベルは Write 権限があれば付け替えられ、Issue のラベルを変えても `pr-guard` は再実行されない（次の push か本文の編集で再判定する）。また main 側の判定器そのものの誤りは、factory の PR で直すまで残る。`pr-guard` を追加・変更する PR 自体は、main にまだその版が無いため新しい判定ではマージ前に検査できず、マージ後の受け入れ確認で確かめる。そのため `pr-guard` は1つ目の防御にとどまり、最終的な防御は聖域に対する CODEOWNERS の承認（Issue #45、[RUNBOOK](../RUNBOOK.md#聖域の承認issue-45)）とする。`tests/scenarios/`・`.github/` はどちらも聖域なので、ラベルを偽っても大野の承認なしにはマージできない。

## 合格シナリオの実行（Issue #47）

`scenarios` チェックは `pull_request`（本文編集を含む）と main push で動く。必須化の定義は `infra/github.tf`。定義の追加と実際の HCP 反映・受け入れ確認は別で、導入時の確認は RUNBOOK に従う。

| 対象 | 実行・合格条件 |
|---|---|
| 実装 PR | `Closes #N` の `issue-N/` をすべて成功させる |
| シナリオ PR | Issue 本文の `シナリオ対象: #M` の `issue-M/` の各テストが検査失敗すること。一部の失敗で常時成功を隠さない |
| PR / main | `completed` で閉じた Issue のシナリオは回帰としてすべて成功させる |
| 無関係の open Issue | 理由をログに出して対象外 |
| `not_planned` など completed 以外で閉じた Issue / API 取得不能 | 失敗。対象シナリオの整理が必要 |
| factory（対応 Issue のラベル）の PR | 全変更パスが聖域か、工場本体に対応する単体テスト（下記4ファイル）の場合だけ対象 Issue の要求を免除。それ以外が混ざれば実装 PR と同じ検査。completed の回帰は常に実行 |
| Dependabot の PR | 対象 Issue の要求だけ免除。Vitest 型・Preview 型とも completed の回帰を実行 |

大野決定（2026-11-27）: 必要な `issue-N/` の実行可能シナリオが0件なら失敗。ただし実装 PR の差分が `content/` と `docs/`（`docs/factory/` を除く）のみなら、その対象の0件を例外成功にする。既存シナリオと完了済み Issue の回帰は省略しない。判定は全変更パスとリネーム元から行い、空の差分・混在・ラベルや本文による申告では例外を認めない。

同日の追加決定: factory の免除も全差分とリネーム元から判定する。聖域は CODEOWNERS の `.github/`・`tests/scenarios/`・`infra/`・`docs/factory/`・ルート `AGENTS.md`・`vitest.config.mts` の所有パスと一致させ、定義のずれをテストで検出する。Issue #100 の `implementation-status.md` の所有者なしの例外は承認だけに適用し、シナリオ判定の聖域パスは変えない。`app/`、`package.json`、通常のテスト、`docs/RUNBOOK.md` などが1つでも混ざれば対象 Issue のシナリオを要求する（軽だけの差分には同じ0件例外を適用）。factory と Dependabot の早期 return で回帰を省略しない。

2026-11-30 の追加決定（Issue #81、大野承認）: 工場本体と対応する単体テストを同じ factory PR で直せるよう、シナリオ免除の許可パスに次の既存ファイルを完全一致で加える（`FACTORY_EXEMPT_TESTS`）。`tests/` 全体や glob は許可しない。

- `tests/pr-guard.test.ts`
- `tests/scenario-runner.test.ts`
- `tests/scenario-reporters.test.ts`
- `tests/scenario-bypass.test.ts`

この一覧はシナリオ免除の条件だけに使う。聖域（`SANCTUARY_PATHS`）・CODEOWNERS・`pr-guard` の許可範囲は変えず、4ファイルは CODEOWNERS の承認対象にも factory 専用の変更範囲にもならない（危険度は「中」のまま）。factory の判定は従来どおり対応 Issue のラベルで行い、全変更パスとリネーム元を検査する。空差分、製品コード・製品テスト・一覧にないテスト・`package.json`・聖域外の docs が1つでも混ざれば対象 Issue のシナリオを要求する。factory でない Issue、Dependabot、シナリオ PR、軽の0件例外の扱いは変えない。回帰テストは、旧 base の判定でも免除される聖域の `.github/scripts/factory-exemption.test.ts` に置く。

必要な対象の0件、skip / todo、未完了 report、起動・収集エラー、runtime error、timeout は合格にしない。シナリオ PR では expect による検査失敗だけを反転し、単なる exit 1 を合格にしない。完了済みの対象は常に回帰として成功が必要。シナリオをまだ導入していない main の回帰対象なしは、対象外0グループとして記録する。

`not_planned` の後片付けは例外として区別する。base にあった対象の実行可能シナリオを head からすべて削除し、PR の全差分がその `issue-M/` の削除だけであることを GitHub API で確認できるシナリオ PR は成功にする。変更・追加・リネーム・他パス混在・一部残存なら失敗する。これは軽の0件例外や新シナリオの検査と別の削除専用経路。

通常のシナリオ追加・変更は対象の実装 Issue が open の場合だけ許可する。`completed` の回帰を変更する PR は、変更前の base 版が通ることで承認しないよう拒否する。変更が必要なら、人が対象 Issue の状態と合格条件を再確認してから進める。未知の closed reason は自動で削除を許可せず失敗させ、人へ返す。

### 書き方と実行境界

ファイルの規約は次のとおり。シナリオ本文は別 Issue / PR で先に main に入れる。`issue-N/` 内の symlink は使えない。

```ts
// tests/scenarios/issue-N/page.scenario.spec.ts（Preview 型）
import { test, expect } from "../preview.mts";

test("トップの見出し", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
```

Preview 型はこの共通 fixture の `page` / `context` を使う。bypass header を直接組み立てたり、`request` / `page.request` に secret を渡さない。共通 fixture は各 HTTP redirect を一段で止め、同じ origin か毎回判定してから header を付ける。外部 origin では既存の bypass header も取り除く。service worker は無効。検証済み origin の `/` に先にアクセスし、HTTP 200 を確認できなければシナリオを起動しない。

ルートの `package.json` は `type: module` を指定していないため、Playwright はシナリオ本文と、そこから読む共通 fixture を CommonJS として変換する。共通 fixture から import するモジュールには、依存・`import.meta`・トップレベル await を持たせない。deployment URL の検査は `.github/scripts/deployment-origin.mts` を runner と fixture で共有し、CLI 入口の `scenario-runner.mts` を fixture から import しない。`tests/scenario-reporters.test.ts` も `type: module` なしの一時プロジェクトで実 Playwright を起動し、読み込み件数と実行結果を確認する（Issue #79）。新モジュールは既存の `.github/scripts/` の対応表と `.github/` の聖域・CODEOWNERS の範囲に含まれる。

共通 fixture は各テストで自動実行し、context の設定後に annotation を付ける。reporter は各テストの annotation が無ければ不合格にする。`@playwright/test` から直接 import し、保護ページへの expect が失敗しただけのテストは反転合格しない。この記録は誤った import の検出であり、悪意あるシナリオによる偽装まで防ぐものではない。

共通 fixture はテスト本体の終了後（`provide()` の後）に `context.unrouteAll({ behavior: "ignoreErrors" })` で横取りを外す。テストが読み込み途中のリクエストを残して終わると、context の終了で route callback の `route.fetch` が失敗し、成功したテストでもテスト外のエラーとして exit=1 になるためである。無視するのはこの終了後の後始末のエラーだけで、テスト中の bypass の付け外し（同じ origin の判定、redirect を一段で止める扱い）と reporter・runner・judge の判定条件は変えない。`tests/scenario-reporters.test.ts` が、応答しないサブリソースを残して終わる成功テストが `passed`・exit=0 になることを確かめる（Issue #86）。

```ts
// tests/scenarios/issue-N/loader.scenario.test.ts（Vitest 型）
import { test, expect } from "vitest";
import { loadContent } from "../../../lib/content"; // 実装 Issue の実際の API に合わせる

test("不正データを拒否", async () => {
  await expect(loadContent("invalid")).rejects.toThrow();
});
```

Vitest 型は Preview から観測できない検査に限定する。上は書式の雛形であり、存在する API の定義ではない。**まだ存在しないモジュールの静的 import は収集エラーになるので使わない。** 実装前は、テスト本文で `existsSync` を expect してから dynamic import するなど、存在しないことを実際の検査失敗として表す。起動・import エラーを成功へ読み替えない。

#### Terraform を評価する Vitest adapter（Issue #103）

Preview から確認できない Terraform の評価には `tests/scenarios/terraform.mts` の `evaluateTerraform` を使う。シナリオからは `../terraform.mts` として import し、base の Vitest 設定が base の adapter に固定する。シナリオ本文は #49 で追加し、この基盤 PR には含めない。

```ts
import { test, expect } from "vitest";
import { evaluateTerraform } from "../terraform.mts";

test("ダミー値の評価", () => {
  expect(evaluateTerraform({
    data: { "data.sops_file.secrets": { data: { SAMPLE: "dummy-only" } } },
    conditions: ['data.sops_file.secrets.data["SAMPLE"] == "dummy-only"'],
  })).toBe(true);
});
```

これは adapter の使用例で、#40 の暗号化データ構造・検証対象の確定ではない。`data`・`resources` は対象アドレスと override の値、`variables` は入力変数、`conditions` は Terraform 式の配列、`expectFailures` は拒否を期待する checkable object のアドレス配列。値は Terraform JSON 構文を使い、式には `${...}` を指定する。条件では実 resource の値・target・キー集合や `issensitive(...)` を評価できる。ただし resource の sensitive 属性は provider schema が再付与するため、`value = nonsensitive(...)` や復号結果全体の nonsensitive 化を検出する証拠にはならない。2026-12-04、大野が選択肢1を採用し、provider schema の機密属性を実評価し、投入前の機密性はソースレビューで補う範囲で #103 を合格とすることを決定した（Issue #103・#40 に記録）。投入前の式・local を含む経路で、途中で値や復号結果全体を nonsensitive 化していないことをレビューで確認する。環境名・キー名だけを列挙するための非秘密部分の扱いは区別する。この決定は PR の Approve・マージの指示ではなく、区分 C の人の承認は別途必要である。空マップは `data` の override に `{}` を渡す。未知環境・不正構造の拒否は、実装で定義する variable validation / precondition 等の対象を `expectFailures` に指定する。単なる起動失敗や構文エラーを「拒否」として検査しない。`check.*` は plan では警告にとどまるため adapter が Error にする。未存在キーの直接参照・未宣言 local の参照・定数だけの条件式も Error になるので、キー集合や for 式を使って不一致を表す。拒否の期待と他の条件を同じ検査に混在させず、拒否対象ごとに独立した検査にする。

Vitest job は base の `setup-terraform.mts` で Terraform **1.16.6** を取得し、固定 SHA256 と照合する。対応は CI の Linux amd64 とローカル検証用 macOS arm64。provider は対象の `.terraform.lock.hcl` にある固定版・hash を `init -lockfile=readonly` で検証する。版・検証値の更新はレビュー対象とし、自動で最新を取得しない。

runner は Vitest 起動前に OS の一時ディレクトリへ対象のルート `.tf` と lockfile だけをコピーし、現行の既知の形の `cloud` block を除いて `init -backend=false -input=false -lockfile=readonly` する。state・SOPS 暗号文・元の `.terraform`・利用者の Terraform 設定・認証環境変数は渡さない。`*.tf.json`・`terraform.tfvars`・`*.auto.tfvars`（tfvars の `.json` 版を含む）は自動読込を黙って落とさないよう、存在したら未対応の入力として Error にする。入力の形や版が変わったら推測して続けず error。provider の取得にはネットワークを使うが、実 provider API・HCP plan / apply は呼ばない。初期化時間はログに記録する。

各検査はさらに別の一時ディレクトリで、共通側が生成する1件の `run` を実行する。`command = plan` と github / vercel / sops の `mock_provider` を固定し、import 済み GitHub repository はダミーで override する。シナリオ側から run・command・provider 接続を差し替える入力は公開しない。初期化済み provider を共有し、検査の終了・例外時と runner の終了・例外時にコピーを片付ける。

adapter は `terraform test -json` の完了件数・diagnostic・status・exit code を照合し、成功は `true`、`Test assertion failed` だけの不一致は `false` を返す。`expect_failures` の対象が拒否されなかった場合も、診断が `Missing expected failure` のみで、1件の完了した検査と exit=1 が一致したときだけ仕様不一致の `false` とする。未宣言の対象や対象名の誤記もこの不一致に含まれ、実装後に成功するまで合格しない。対象名のレビューも必要になる。シナリオは戻り値を必ず `expect(...).toBe(true)` で検査する。初期化失敗・起動不能・構文/評価エラー・timeout・不正/欠落 report・件数不一致・別エラーの混在は通常の Error であり、assertion に変換しない。reporter・反転合格・pr-guard の既存判定は変更しない。

既定の Vitest test/hook timeout は **15秒**、runner の子プロセス timeout は **180秒**を維持する。事前 init は最大120秒、各 Terraform 評価は最大10秒で打ち切り、初期化を test/hook 内へ入れない。`.github/scripts/terraform-scenario.test.ts` は固定版の実行と実 Vitest report を使い、成功・不一致・起動不能・評価エラー・拒否の検査と、既存 judge の pass/fail を確認する。実秘密・実 API・HCP state の移行や plan はこの検査の証拠に含まれない。この自己テストのダミー入力は #40 の環境別 map（`data` と `raw` を同じ構造から作る）に合わせ、環境の分離・target・resource ID の形式は検査しない。それらは `tests/scenarios/issue-40/` が検査する（Issue #170）。

全 Vitest シナリオが事前 init に依存するため、Terraform を直接使わない検査も registry 障害や版の不一致では Error で止まる。base の固定版と head の required_version を照合するので、両者を同時に上げるだけでは既存 Vitest 回帰を通せない。版上げは対応版を移行する別 factory Issue で手順を承認してから行い、本 PR では自動追従や不一致の許容を設けない。

2026-12-04 JST のローカル実測（macOS arm64、Terraform 1.16.6、現行 infra のダミー override）は、init 1991 ms、成功評価1473 ms、不一致評価557 ms。性能保証ではなく、CI の Linux では同じ実行テストで既定 timeout 内の完了を改めて確認する。

通常の `pnpm test` はシナリオを除外するので、実装前の失敗シナリオが main の `ci` を壊さない。実行には base の Vitest 本体・`tests/scenarios/*config.mts` / reporter を使い、個別対象のファイルだけを CLI 引数で選ぶ。head の依存 install は `--ignore-scripts` で行い、`vitest` import も base に固定する。`.github/` と `tests/scenarios/` の共通部分の変更は factory PR に限る。

Issue #164: Vitest runner は対象コードの checkout を cwd と `--root` に指定する。scenario 設定の `@/` はその cwd のルートへ解決し、設定ファイルが置かれた base checkout は参照しない。手動実行も対象 checkout を cwd にして base の config を指定する。入れ子の `@/` import にも同じ契約を適用する。React/TSX は base の `@vitejs/plugin-react` で変換する。`vitest` と Terraform adapter の既存固定 alias は維持する。

検証証拠（2026-12-24、Node v24.22.3）: `pnpm exec vitest run tests/scenario-reporters.test.ts` は 19 tests passed、exit 0。base の実 config / reporter と別ディレクトリの対象 checkout を使い、React の明示 import を持たない `Header.tsx` → `@/content/scenario-fixture` を評価した。実 report は正しい fixture が planned=1 / passed / exit=0、不一致が planned=1 / assertion / exit=1。解決不能な入れ子 import は error=true / exit=1 となり pass・fail のいずれも不合格。既存の skip・runtime error・0件・timeout の反転拒否も同じテストで検査する。製品 Header や公開ページは追加しない。

`plan` は GitHub API の最新 PR / Issue と差分を取得し、Preview 型には対象 SHA・環境・Vercel bot の成功 deployment と status を照合した HTTPS の `*.vercel.app` origin を渡す。PR 本文の URL、別 SHA、任意ドメイン、URL 内の認証・パス・クエリは受け付けない。Preview が未作成なら10秒間隔で最大60回取得し、取得不能なら失敗。待機中の HTTP 5xx だけは次の試行へ進め、401/403 などは即座に失敗させる。main は同じ SHA の production deployment を使う。GitHub の deployments 投稿が無効なら成功へ代替せず失敗する。実データの環境名は、2026-11-30 の受け入れ確認で、Preview は `Preview`、main は `Production` と確認した（[RUNBOOK](../RUNBOOK.md#受け入れ確認の結果2026-11-30)）。

`plan` と最終集約は base 側の runner を使う。導入専用 bootstrap は設けない。base に runner が無い導入 PR では新しい `scenarios` は実行不能だが、導入前にはまだ必須チェックではない。人が既存の必須チェックと plan を確認して導入し、main の新しい runner で回帰と必須化を確認する。runner / workflow の改変は別の base 側 `pr-guard` の必須チェックでも拒否する。実装・回帰のシナリオ本文は base を使い、シナリオ PR の検査対象だけ head を使う。Vitest 実行 job は対象 head の依存・コードを扱うが secrets は渡さない。Preview 実行 job は base の依存・設定・reporter と、選択した `issue-N/` だけを使い、head の install を実行しない。

Vitest 型は実装コードと同じプロセスに入るため、悪意ある実装が環境変数や report を操作することまで防ぐ独立した検証境界ではない。base の実行器への固定で依存・install による単純なすり替えを抑えるが、Preview からの外部検査を基本とし、この限界とソースレビューを残す。

report はテスト ID・planned / 実行件数・status だけを出し、生の stdout / stderr、テスト名・エラーの expected / actual、HTTP レスポンス、trace / screenshot / video は保存・アップロードしない。SHA と実行エンジン・対象 Issue・exit code をログに残す。API エラー、job 失敗、report 欠落でも最終 job `scenarios` は失敗する。

子プロセスの stdio は ignore にし、大量のログによる maxBuffer 超過で検査が中断しないようにする。secret 未登録・事前アクセス不良・起動不能・timeout・report 欠落は runner が持つ固定文で出し分ける。外部からの不明な例外の本文は出さない。両 engine が必要なグループでは engine 別 report の欠落・重複も拒否する。

`issue-N/` のテストは `.scenario.test.ts` / `.scenario.spec.ts` に限定する。別拡張子や `.test.ts` / `.spec.ts` だけの名前など、テストらしいファイルを黙って除外せず失敗させる。補助ファイルは通常の `.ts` などで置ける。symlink は tests / scenarios の入口と配下で拒否する。

Issue の状態やラベルの変更だけでは既存 PR を再判定しない。成功後に completed / not_planned が変わると証拠が古くなるため、必要な PR を再実行する。strict と main push の回帰はこのずれを完全には防がない。main は SHA ごとに concurrency group を分けて新しい push でキャンセルせず、PR の古い run だけをキャンセルする。

将来別リポへ移す際は Preview シナリオ、共通 fixture / 設定 / reporter と実行入口を一緒に移し、対象 SHA と検証済み origin を入力として渡す。Preview 型はアプリのソースを import しない。Vitest 型は対象コードの checkout が別途必要となる。

### bypass の自動利用と残るリスク

2026-11-27、大野が Claude と確認した結果（共有情報）: `ssoProtection` enabled / `deploymentType=all_except_custom_domains`、passwordProtection / trustedIps 無効。Preview と本番の `*.vercel.app` は保護対象。

同日、大野は required reviewer のある Environment を使わず、自動実行することを決定した。PR を出せる主体は大野と `selecao-agents`、fork に Actions secret が渡らないという運用前提に基づく。secret を受け取る同一リポジトリのシナリオコードや workflow は外部へ鍵を送る能力を持つため、origin 制限・ログ抑制だけでは意図的な窃取を防げない。CODEOWNERS / pr-guard はマージを止めてもレビュー前の実行を止めない。実行時の信頼の境界は PR 作成権限であり、権限を広げる際は再検討する。

漏えい時の影響は **保護された Preview と本番 `*.vercel.app` の閲覧**。鍵の失効・再発行が必要になる。bypass はアプリ独自の認証を代替するものではなく、到達できる endpoint に副作用がある場合はその挙動も別途評価する。Vercel は最初の bypass を `VERCEL_AUTOMATION_BYPASS_SECRET` システム環境変数として deployment に公開するので、GitHub だけに存在する鍵とは扱わない。

鍵は大野が Vercel で発行し、`infra/secrets.enc.yaml` に一度保存する。Terraform は予約キーを通常の Vercel 環境変数一覧から除き、`github_actions_secret` と `github_dependabot_secret` に同じ値を渡す。Dependabot の run は Actions secret を使えないため、同名の Dependabot secret も必要。`vercel_project_protection_bypass` は secret を含む ID が非 Sensitive なので使わない。鍵がない状態では両 secret resource は0件で、通常のローカル検証は可能。ただし実際の Preview 検査は未登録を失敗にする。登録・HCP 権限・更新手順は RUNBOOK を参照する。

## 4. 危険度と承認

変更ファイルの場所で機械的に判定する設計とする。

| 区分 | 対象 |
|---|---|
| 軽 | `content/`・`docs/`（聖域を除く） |
| 中 | `app/`・`components/`・テスト（`tests/scenarios/` を除く） |
| 重 | 依存（`package.json`・`pnpm-lock.yaml` など） |
| 聖域 | `infra/`・秘密情報・認証・AGENTS.md・CI・`tests/scenarios/`・`docs/factory/` |

複数区分に該当する変更は重い側で扱い、`docs/factory/` は `docs/` の一部でも聖域とする。ただし `docs/factory/implementation-status.md` だけに事実を記録する変更は聖域の承認を不要とし、内容が B・C に当たらなければ A とする（2026-12-04、大野決定、Issue #100）。CODEOWNERS はファイル単位なので、このファイルでルール・判定を変える場合は引き続き C として人の判断を待つ。ほかの `docs/factory/`・`AGENTS.md`・`.github/`・`infra/`・`vitest.config.mts`・`tests/scenarios/` の承認は残す。factory PR のシナリオ免除で許可する工場の単体テスト4ファイル（[合格シナリオの実行](#合格シナリオの実行issue-47)）は区分を変えず「中」とする。パス判定の成功は秘密情報の保存許可ではなく、その扱いは AGENTS.md に従う。

### マージの区分（2026-12-04、大野決定、Issue #96）

区分 A・B・C の定義、A のマージ条件と操作、B の独立レビューは、グローバルルール `~/.agents/AGENTS.md` の「マージの境界線」に従い、ここに複製しない。正本を読めない環境では A として扱わず、人に返す。このリポ固有の差は次のとおり。危険度の区分（上の表）は聖域の承認と今後の機械判定のために残し、マージの可否は次の区分で決める。

| 区分 | このリポの対象 |
|---|---|
| A | 本番の表示や動作が変わらない `docs/`（聖域を除く）とテスト（`tests/scenarios/` を除く）だけの変更、および `docs/factory/implementation-status.md` だけに事実を記録する変更。パスが該当しても、内容が B・C に当たるものは除く |
| C | `app/`・`components/`・`content/`・依存（Dependabot の PR と patch / minor 更新を含む）。main へのマージで本番に出るため。上の事実記録の例外を除く聖域と CODEOWNERS の対象、上のどちらにも挙げていないパスも C とする |

B はグローバルルールの定義のとおり。B と C の両方に当たる変更は C とし、B の独立レビュー2回も省略しない。

B・C のマージは人が判断し、人が「マージして」と明示した後は実装担当がマージできる。条件がそろった最新 SHA への大野（`YusukeOhno16`）の Approve も明示を兼ねる。必要な独立レビュー・必須 CI・そのほかの条件がすべて最新 SHA で確認済みであること、Approve 後に新しいコミットが入ったら原則として再び人に渡すこと、保留・修正の指示を優先すること、AI は人の名義で Approve しないことを含め、グローバルの「マージの境界線」の流れ4に従う（Issue #100）。

ただし、main の取り込みだけで、PR の差分（ベースとの差分のパッチ全文）が Approve 時と完全に一致し、別の AI が新 SHA で一致を再確認して PR に記録し、新 SHA の必須 CI が成功したときは、前の Approve を引き継ぐ。コンフリクトの解消など、内容が1行でも変われば引き継がない（2026-12-04、大野追加決定、Issue #100）。

A・B・C のどれでも、上記の事実記録の例外を除き、聖域の人のレビュー・承認（CODEOWNERS）を弱めない。この設計書の規則と AGENTS.md の変更には人（大野）の承認が必要。危険度の「軽」「中」は A を意味しない（例: `content/` は軽だが C）。
