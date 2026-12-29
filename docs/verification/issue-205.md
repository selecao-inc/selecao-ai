# Issue #205 修正・検証記録

2026-12-29、Codex 実装担当。初回調査で停止後、main が #206 によるシナリオ追加を決定し、実装を再開した。#206 のシナリオ PR #208（`775b63cc6dc7ee73b18158b90a282f6963cc272d`）を main から取り込み済み。正式 CI と Claude レビューの結果は PR #207 に記録する。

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

## 初回停止の経緯（main の追加指示により再開済み）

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

## 初回の方針案（採用せず）

推奨: 別の factory Issue/PR で、不具合修正 Issue と既存合格シナリオの対応方法を人が決める。
その変更が main に入った後、順番を再確認して取り込み、本 Issue の実装を再開する。
本 PR で CI の免除やラベル変更による回避は行わない。

修正候補は、CSS 変換後のファイル名を通常 CSS に固定する `as: "*.css"` を見直し、CSS Modules の判定を維持する最小修正。
Next.js のローカル型定義でも `as` は出力拡張子の変更と説明されている。実際の修正・効果検証は未実施。

main からの順番回答: #124 / PR #204 は next.config.ts を変更せず、重複なし。
原則 #124 → #205 → #128。本件が先に条件を満たせば #205 を先行可。
取り込み・マージの直前に `[ORDER-CHECK issue:205]` を再送する。

## 修正

`next.config.ts` の `as: "*.css"` のみ削除し、理由のコメントを追加した。loader は維持。
CSS Modules のファイル名を通常 CSS に変えず、Next.js 標準の CSS Modules 処理に渡す。
サービスの JSX・CSS・文言・共通 UI・依存は変更しない。
通常 CSS への移行案は不要になったため採用しない。

`tests/css-modules.test.ts` は実設定の rules とサービス用 CSS を一時 Next.js アプリでビルドする。
11クラスのスコープ付きクラス名・対応する CSS ルール・通常 CSS・Tailwind の flex が出ることを検査する。
修正前はビルド自体が成功しても `caret: expected 'undefined' not to be 'undefined'` で exit 1、修正後は exit 0 を確認した。
fixture の生成先は依存を再取得しない `.scenario-work/`。終了時に自分の fixture だけ片付ける。

修正後の本体 build も exit 0。`.next/server/app/services/*.html` の6サービスすべてで、undefined を含む class 属性は0件。
Orca のブラウザでも `/services/ai` の typing 要素に `_7oghiW_typing` 等が付き、390px では `white-space: normal`、typing の動きは none、比較全体には実行中の動きが7件あることを確認した。

## 画面の比較

Orca の同一タブで修正前・修正後の production server を撮影。viewport は PC 1280×900、スマホ390×844（mobile/touch）。PNG は端末の backing scale により各2倍の画素数。
フォントの読み込み完了後、撮影時だけ CSS animation/transition を停止して比較した（本番コードへの変更ではない）。従来トップの JavaScript デモは CSS 停止とは独立して動く。
全画面の原寸 PNG を `issue-205/before/`・`issue-205/after/` に保存した。

|サービス|1280px|390px|デザイン控えとの照合|
|---|---|---|---|
|AI|[画像](issue-205/after/1280-services-ai.png)|[画像](issue-205/after/390-services-ai.png)|集計表・メール・入力中文字の表示を確認|
|IT|[画像](issue-205/after/1280-services-it.png)|[画像](issue-205/after/390-services-it.png)|相談・アカウント表・チェックリストを確認|
|Web|[画像](issue-205/after/1280-services-web.png)|[画像](issue-205/after/390-services-web.png)|編集画面・スマホ画面・問い合わせ表を確認|
|セキュリティ|[画像](issue-205/after/1280-services-security.png)|[画像](issue-205/after/390-services-security.png)|パスワード表・チャットの表示を確認|
|顧問|[画像](issue-205/after/1280-services-advisor.png)|[画像](issue-205/after/390-services-advisor.png)|検索・相談・料金比較表を確認|
|チーム|[画像](issue-205/after/1280-services-team.png)|[画像](issue-205/after/390-services-team.png)|タスクボード・レビュー表・チャットを確認|

6件とも `docs/design/screens/{pc,sp}-Service*.jpg` と並べて目視した。
PC の控えは1440pxを960pxに縮小したものなので、1280pxの実画面との画素一致ではない。
スマホの比較見出しが早く折り返される差は #126 の2026-12-29大野決定で受け入れ済み（Scroller の調整は #203）。今回そのレイアウトを変更しない。
その他の余白・文字組みを完全一致と判定するものではなく、本件の画面イメージと全体構成の確認。

他画面はトップ・サービス一覧・FAQ・会社概要・プライバシー・問い合わせ入力・404の各2幅、計14枚を前後比較した。
12枚は RGB 全画素一致。PC 404 は数字の縁6画素のみ（目視で配置・字形の差なし）。スマホの旧トップは119画素、入力デモのカーソルと「…」の進行差だった（切り抜きで確認）。
寸法・差分画素数・差分範囲は [pixel-comparison.json](issue-205/pixel-comparison.json)。12枚完全一致、2枚の差は上記に限定され、他画面のレイアウト変化は確認されなかった。

## 修正後のローカル検証

Node 24.22.3、install・lint・typecheck・test・build は exit 0（test: 21 files / 262 tests）。最終コミット SHA の検証結果は PR に追記する。
既存 #126 の36件はファイルを変えず、ローカル production server に対して Playwright で全件成功（36 passed、exit 0）。
実行時だけ `.scenario-work/issue-205-local.config.mts` で baseURL を localhost に設定し、共通 fixture の必須入力には架空の vercel.app origin と `local-dummy` を使用した。秘密情報・外部通信・fixture の変更はない。
これはローカルの動作検証で、正式な Preview CI の代わりではない。

## #206 取り込み後の再検証

main の取り込みは main から許可を受け、コンフリクトなく完了した。
製品コード・回帰テスト・撮影画像は変更せず、シナリオ自体の編集もしていない。
取り込みコミット `320b0d9056fb7cbe93704f5513e520c526e5bfc0` で install・lint・typecheck・test・build はすべて exit 0（21 files / 262 tests passed）。
ビルド出力の6サービスの class undefined は引き続き0件。
同じローカル接続方法で、取り込んだ #205 の12件と既存 #126 の36件を一緒に実行し、`48 passed (34.8s)`、exit 0。#205 の全6ページで配信 HTML・描画後 class・typing/caret/blink・5種類以上の動きの検査が成功した。

未完了: #205 と全回帰の正式シナリオ CI、Claude 独立レビュー、必須 CI、マージ。マージの直前に ORDER-CHECK を再送する。
