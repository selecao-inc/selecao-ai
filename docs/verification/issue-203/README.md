# Issue #203 の検証記録

## 対象と変更

2026-12-30、Codex が実装・撮影。基点は `74f5e7d7a09c4fa6739a7af0a313c5d900a4c67b`（PR #210 マージ後）。実装の SHA と正式 CI は PR に記録する。

`Scroller` の `reserveArrowSpace` は既定 `true`。サービス詳細の `BeforeAfter` の2列だけ `false` を渡し、390px の題名から矢印分の右余白88pxを外す。題名の左右4pxはキャンバスどおり維持する。文章・依存・横送りの処理は変更しない。

## 撮影と比較

Orca 内蔵ブラウザで localhost の `next dev` を開き、幅390px・1280px、高さ844pxで撮影した。`document.fonts.ready` を待ち、撮影時だけアニメーション・transition・開発用インジケーターを無効化した。同じ条件で修正前後を撮影し、Retina の原画像で比較してから、保存画像をCSSピクセルの大きさに縮小した。

- `before/<幅>-<ID>.png`・`after/<幅>-<ID>.png`: ai／it／web／security／advisor／team の6サービスと、サービス一覧（IDは services）。全28枚。
- `mobile-comparison.png`: 6サービスのデザインの控え（canvas）と修正後（after）の冒頭1100pxを横に並べた比較画像。
- `comparison.json`: 原画像のピクセル比較と、DOMで測った題名の行数・既定の見出しの右余白。

Codex の見比べでは、390px の6サービスの「いま」「これから」の題名は、控え `docs/design/screens/sp-Service*.jpg` と同じくすべて1行。矢印はラベルの右にあり、題名との重なりは見られない。PCの比較の2列も維持している。ページ全体には既存の書体や上下位置などの差があり、本件は題名の折り返しだけを対象とする。

| 比較対象 | 結果 |
| --- | --- |
| 1280pxの6サービス＋サービス一覧 | 修正前後の原画像が全ピクセル一致 |
| 390pxのサービス一覧 | 修正前後の原画像が全ピクセル一致 |
| 390pxの既定のScroller（6サービスの「こんなご相談」） | 題名の行数減少による上下移動を揃えて領域を比較し、全ピクセル一致。見出しの右余白は6ページとも88px |
| 390pxの比較の題名 | before・afterとも6ページすべて1行。ai・it・webは2行から1行、teamはafterだけ2行から1行。security・advisorは元から1行で画面全体が一致 |

サービス一覧は現状 `Scroller` を直接使用しないが、依頼の影響確認対象として撮影した。実際の呼び出し元は `components/service/BeforeAfter.tsx` と `Sections.tsx` のみ。

## ローカル検証

Node v24.22.3 を PATH の先頭に置いた。以下はすべて exit 0。

| コマンド | 結果 |
| --- | --- |
| `pnpm install --frozen-lockfile` | 成功 |
| `pnpm lint` | 成功 |
| `pnpm typecheck` | 成功 |
| `pnpm test` | 20ファイル・258件成功 |
| `pnpm build` | 成功、文章データ検証もPASS |

`tests/scenarios/issue-{203,126,205}/` をOSの一時ディレクトリに写し、共通fixtureのimportだけを `@playwright/test` に置き換えて localhost 向けに実行した。#203は7件、#126は36件、#205は12件、計55件成功・exit 0。保護された原本は変更していない。これは正式Preview型CIとは別の補助検証で、正式な report・judge は PR で確認する。

開発サーバーが自動追記した `AGENTS.md` のブロックは、サーバー停止後に除去した（差分なし）。`next dev` のサービス詳細には既存の `params` アクセスに関する診断とCSPの `eval` 診断が出るが、該当箇所は本件で変更しておらず、上記の本番buildは成功している。

## 残る確認

PR #210 ではキャンバスとの見た目の一致を人の確認に残している。上記はCodexの見比べの結果であり、人の確認を完了した記録ではない。Claudeの独立レビューと必須CIを揃えた後、必要な画面確認をmainへ返す。
