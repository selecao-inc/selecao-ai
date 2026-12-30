# Issue #128 の画面確認

ローカルの本番ビルド（`pnpm build` → `pnpm start`。鍵なしなのでモック12件、文面は【仮】）を Playwright の Chromium で開き、CSS 幅 1280px と 390px で全体を撮った。撮影対象は、main（c89c017。#124 を含む）を取り込み、一覧の行を #124 の `NewsRow`、詳細の日付を `formatNewsDate()` に置き換えたコード（この README と画像を更新したコミット）。詳細の2枚は置き換え前と同じ画像だった。

| 画面 | PC 1280px | スマホ 390px | 控え |
| --- | --- | --- | --- |
| 一覧 `/news` | `pc-News.png` | `sp-News.png` | `docs/design/screens/{pc,sp}-News.jpg` |
| 一覧 `/news?page=2` | `pc-News-page2.png` | `sp-News-page2.png` | （控えなし。ページ送りの2ページ目） |
| 詳細 `/news/mock-news-2` | `pc-NewsDetail.png` | `sp-NewsDetail.png` | `docs/design/screens/{pc,sp}-NewsDetail.jpg` |

横のはみ出し（`scrollWidth - clientWidth`）は6枚とも 0px。

## 控えとの比較

- 一致: ページ見出し（パンくず・NEWS・見出し・リード）、一覧の枠線カード（日付・タグ・タイトルの横並び、スマホは日付とタグの下にタイトル）、ページ送り（現在のページは黒丸、番号・「次へ →」）、一覧の下の相談への誘導、詳細の日付とタグ、本文の幅 800px、前後のお知らせのカード（スマホは縦に2枚）、「お知らせ一覧へ」（PC は文字幅、スマホは横幅いっぱい・文字中央）、詳細に相談への誘導が無いこと
- 差分: 控えの日付・タイトルは `[ YYYY.MM.DD ]` などの差し替え前提の仮置きで、画像はモックの値。控えのページ送りは3ページ分の例で、モックは12件なので2ページ
- 本文の箇条書き・番号付きは控えに無い。モックの本文で描画を確かめた
