# Issue #125 画面確認

2026-12-25、Node 24.22.3 の本番ビルドを localhost:3125 で起動し、Orca 内蔵ブラウザーで撮影。PC 1280×900、スマホ390×844。全ページ撮影時だけ `.rise { animation: none !important; }` をブラウザー内に適用した（製品コードは変更していない）。

控え `docs/design/screens/pc-Services.jpg`（元1440px）・`sp-Services.jpg` と比較し、PC3列、スマホのサービス名と矢印の1行、相談の選択5件・ボタン・CTA・フッターの構成を確認。幅の違いによる折り返し、既存共通トークンの見出し寸法は控えのインライン指定と完全一致ではない。人による最終的なデザイン確認はPRで行う。

同じシナリオ本文をOS一時フォルダーにコピーし、preview fixtureだけを標準Playwrightの再exportに置き換えて、ローカル本番ビルドに実行。5件すべて成功、exit 0。保護されたVercel Previewでの正式な結果はCIで別途確認する。シナリオ原本とCIは変更しない。
