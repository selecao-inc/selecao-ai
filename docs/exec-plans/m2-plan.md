# M2 の差分と実装計画（提案）

記録: Codex、2026-12-22 JST、Issue #152。
現状の基準SHAは `c13f9b2e0cfe722d9b0afd1823a453f6cb3c6da2`。
参照したデザインは PR #151 の head `3be66421180ad9a41184948c05c4f456c0ab75c9`。`docs/design/` はそのブランチを `git show` で読んだ参照先で、まだmainにはない。このPRは #151 のマージ後にマージする。#151のheadが変われば差分を確認し、本計画を更新する。

本書は実装を許可したり未決仕様を採用するものではない。この計画のマージまで #119 等の実装には着手しない。現状の根拠と未確認範囲は `m2-current-state.md`。Issue本文・コメントとデザインREADMEを根拠にし、ファイル名・順序の見込みはすべて**推測・提案**である。

## Issue ごとの対応

全行に関連する通常テストとdocs更新を含む。シナリオ欄は先行マージが必要な別Issue。デザイン欄の `{pc,sp}` は両幅のスクリーンショットを表す。API等に直接の画面デザインはない。

| Issue | 触るファイルの見込み（推測） | 前提Issue | シナリオIssue | デザイン参照 | 衝突しそうな相手（推測） |
|---|---|---|---|---|---|
| #119 デザイン基盤 | `app/globals.css`・`app/layout.tsx`・`components/ui/*`・`public/favicon*` | なし | #134 | `docs/design/README.md`・`docs/design/screens/pc-DesignSystem.jpg`・`docs/design/canvas/{Header,Footer,Favicon}.dc.html` | #42/#122(layout)、#124(旧CSS)、#124〜#129(共通部品) |
| #120 文章データ | `content/{services,consults,faq,company,tags}*`・`lib/content/*`・依存 | なし | #135 | `docs/design/canvas/{Services,ServiceAi,ServiceIt,ServiceWeb,ServiceSecurity,ServiceAdvisor,ServiceTeam,Faq,Company}.dc.html`・対応する `docs/design/screens/{pc,sp}-Services.jpg` 等 | #42/#121/#132/PR #114/#118(依存)、#124(home.ts削除) |
| #42 受付API | `app/api/contact/route.ts`・`lib/contact/*`・BotID初期設定・依存 | 本文はなし、#40の環境契約を使用 | #50 | `docs/design/screens/{pc,sp}-Contact*.jpg`（入力項目だけ。HTTP契約は#42） | #119(layout)、#122(config/CSP)、#129(schema)、#130〜#132(差し替え口) |
| #121 お知らせ取得 | `lib/news/*`・依存 | なし、実通信は手作業後 | #136 | `docs/design/screens/{pc,sp}-News*.jpg`（データ形の参照） | #42/#120(依存)、#124/#128(取得契約)、#133(環境変数) |
| #122 CSP等 | `next.config.ts`・必要なら `proxy.ts` | なし、#42とBotIDの許可元を調整 | #137 | 画面なし。#122本文 | #42(config)、#119(font/layout)、#121(ISR) |
| #123 依存の待ち日数 | `.github/dependabot.yml`・`pnpm-workspace.yaml`・`docs/RUNBOOK.md` | なし | 未登録。免除可否は後述 | 画面なし。#123本文 | Dependabot全般、#121/#133(RUNBOOK) |
| #124 トップ | `app/page.tsx`・`components/home/*`、旧ConversationDemo・timeline・home.ts・対応テストの削除/更新 | #119・#120、最新お知らせを使うなら#121追加案 | #138 | `docs/design/screens/{pc,sp}-Main.jpg` | #119(CSS)、#120(homeデータ)、#128(news契約) |
| #125 サービス一覧 | `app/services/page.tsx`・`components/services/*` | #119・#120 | #139 | `docs/design/screens/{pc,sp}-Services.jpg` | #126(services配下)、#120(相談5件データ) |
| #126 サービス詳細6件 | `app/services/[slug]/*`・`components/service/*` | #119・#120 | #140 | `docs/design/screens/{pc,sp}-Service{Ai,It,Web,Security,Advisor,Team}.jpg` | #125(共通services)、#119(横スクロール)、#129(service ID) |
| #127 FAQ等 | `app/faq/*`・`app/company/*`・`app/privacy/*`・`app/not-found.tsx` | #119・#120 | #141 | `docs/design/screens/{pc,sp}-{Faq,Company,Privacy,NotFound}.jpg` | #120(原稿)、#129(同意先)、#149(旧privacyシナリオ) |
| #128 お知らせ画面 | `app/news/*` | #119・#121 | #142 | `docs/design/screens/{pc,sp}-{News,NewsDetail}.jpg` | #124(news部品/取得)、#121(ページ送り契約) |
| #129 問い合わせ画面 | `app/contact/{page,confirm,thanks}*`・フォーム部品 | #119・#42 | #143 | `docs/design/screens/{pc,sp}-Contact{,Confirm,Thanks}.jpg` | #42(schema)、#126(service ID)、#127(privacy) |
| #130 Notion登録 | `lib/contact/notion.ts`・必要なら依存 | #42 | #144 | 画面なし。#130本文（DB項目） | #131(Notion行URL)、#132(依存)、#133(変数) |
| #131 Slack通知 | `lib/contact/slack.ts`・必要なら依存 | #42、#130の返す行URL契約 | #145 | 画面なし。#131本文 | #130(行URL)、#132(依存)、#133(変数) |
| #132 自動返信 | `lib/contact/mail.ts`・依存 | #42 | #146 | 画面なし。#132本文（固定メール） | #130/#131(依存/送り先)、#133(変数/回数制限) |
| #133 環境配線 | `infra/*`・`docs/RUNBOOK.md`・`docs/ARCHITECTURE.md` | #40・#121・#130〜#132・鍵発行の手作業 | #147 | 画面なし。#133本文 | #40/PR #117(infra)、#123(RUNBOOK)、各送り先(変数名) |

## 波0〜2と統合順（提案）

1. **波0の前**: #151→本計画の順でマージ。#148/#149の片付けは各専用PRで、人のマージ可能な時間と合わせて旧Issueを閉じる。#49/PR #108→#40の順を守る。#50・#134〜#137を各実装の先行シナリオとして準備し、下の不整合を先に解消する。
2. **波0**: #119・#120・#42・#121・#122・#123・#40は本文上並列の候補。ただし共通ファイルは並列編集しない。#119のlayout、#42のBotID初期設定、#122のconfigは担当範囲と統合順を先に確定する。依存追加は #120→#42→#121 の順を提案し、各PRを最新mainで検証する。#123のシナリオ不足を解決してから着手。#40は#49先行。環境変数名・HTTP/送り先契約の未決は実装前に人へ戻す。
3. **波1**: #138〜#146の各シナリオを先行マージしたうえで、#124〜#129を担当パス別に並列化。#124は#121後を推奨。#125と#126は `app/services/layout.tsx` や共通barrelを重複新設しない。#130〜#132は #42 の差し替え口を固定して並列に作り、#131は#130のURLをモックで受ける契約を先に合わせる。実APIへの結線は担当を1人に決める必要がある。
4. **波2**: #147→#133。#40・#121・#130〜#132の全PRと人の鍵準備の完了を確認する。HCP plan・Preview送信無効・本番専用キー分離・Firewall・人の承認を確認し、反映と実通信の証拠をモック検証と分ける。回数制限方式・有料サービス利用・秘密値投入はAIが確定/実行しない。

全波で `docs/ARCHITECTURE.md` が共通、#120はDECISIONS、#121/#123/#133はRUNBOOKも重なる。各PRが自分の変更を文書化し、マージ順で再調整する。package/lockfileは上記順を土台に #132・その他SDK追加も直列化する。Dependabot #114/#118との先後は着手前に決め、#110/#111/#117を製品PRへ混ぜない。製品Issue側でCIやシナリオの変更が必要になったら止めて別Issueへ戻す（`verification.md`）。

## 本文・合格条件の不整合と修正案

この節はIssueを編集する提案であり、本Issueでは本文もシナリオも書き換えない。

| 対象・根拠 | 食い違い・不足 | 直し案 |
|---|---|---|
| #119本文→12/22コメント→デザインREADME | スマホ2段メニューからドロワーに変更。余白も初回コメント56/40から44/28へ変更。共通部品も追加 | 本文へ最終トークン・ドロワー・横スクロール・カード等を集約。#134に開閉/aria-expanded・矢印/端・reduced motionを追加案。画像比較は人の判定を残す |
| #120・#125コメント、#135 | スマホ先頭5件をデータに持つ指定が本文/シナリオに不足 | is-pick相当の属性と5件条件・残り18件への開閉をデータ/画面双方の合格条件に加える |
| #124本文の最新お知らせ、前提A1/A2のみ | #121依存が抜ける。コメントでSPヒーロー背景非表示 | #121を前提に加え、#138にSP背景非表示と最新表示の検査案。旧部品・timeline・home.tsと専用テストの削除範囲を明文化 |
| #126本文・#140 対 #126最終コメント/デザインREADME | SP縦並びだけでは、いま/これから各横スクロール、可変高さ、端の矢印を検証できない | #140に390pxの横送り・端無効・キーボード・動き抑制を反映する。実装PRでシナリオを書き換えない |
| #128最終コメント・News.dc.html 対 #121/#142 | ページ番号/次へが追加。件数/URL/範囲外の契約がない | #121と#128に取得/ページ送り契約、#142に遷移・末尾/0件検査を追加案。件数は人判断 |
| #129/#143 対 #42/#50 | Previewは送信無効・200不可なのに入力→確認→完了を要求 | 成功はモックのVitest、Previewは失敗で完了しないことに分ける案。テスト専用の本番送信有効化はしない。人が検証方式を決める |
| #42本文/#50 | 成功条件が「初期案・大野さん確認」。BotID検証不能やSlack/mail失敗、漏えい防止を#50の列挙だけでは網羅しない | 成功定義を人が確定し、HTTP・BotID・副作用0回・PII非保存/非露出の対応表をシナリオPRで示す |
| #130〜#132 | 差し替え口のサンプルだけではNotion行URLの受渡し・実API結線の担当が未定 | #42の型/結果分類に行URLを含める案、各送り先は専用ファイル、結線所有者と合流順を事前合意 |
| #132/#146 | 「一定時間に1通」の時間・保存方式が未決。#42のサイト側PII非保存と関係 | 時間と状態保持の方式を人に確認し、保存・ログ・期間を合格条件に追加する。メールアドレス等を独断で永続化しない |
| #133/#147・#40 | キー名とFirewall方式は計画で決める指定だが人の判断が必要。#40の旧CONTACT_TO契約と新通知先も相違 | #40との差分契約を確認し、採用名/環境別配布を決めてから#147へ反映。Firewallの実設定とHCP planは別の証拠にする |
| #122/#137・next.config.ts | nonceを基本とするが方式未決。cacheComponents/ISR/BotIDとの整合が未確認 | CSP方式・対象経路・許可元を確定し、静的生成/キャッシュへの影響と実レスポンスを検証する |
| #123・verification.mdのfactory免除 | 対応シナリオIssueなし。非聖域のpnpm-workspace.yaml/RUNBOOKが混ざるためfactoryだけでは免除されない | 別scenario Issueを先行させる案を人に確認。0件例外を得る目的で変更を抜いたりCIを弱めない。cooldownのecosystem対応/脆弱性例外は実装時に公式仕様で確認 |
| #127/#141・デザインREADME | FAQ仮文・privacy専門家確認/公開日、読み込み中・エラー・0件の扱いが完了条件で具体化されていない | 公開可否と未承認文面の扱い、#121/#128/#129の状態ごとの期待表示を人が指定し、機械検査と目視確認を分ける |
| #134〜#147・#50共通 | 検査入口/モック注入方法未定のものがある。通常のpnpm testはシナリオを実行しない | 実装担当以外が入口契約を先に記録し、単なるimportエラーを反転しない。全件の検査失敗→実装後成功をそれぞれ証拠化 |

## 大野の判断が要る点

未決点の採用はこの計画では行わない。推奨案も決定ではない。

| 判断 | 推奨案（未採用） | 決定が必要な時点 |
|---|---|---|
| #42のNotion成功＝200、後続通知失敗時の扱い | 本文の初期案を明示確定し、自動再送しない | #50/#42前 |
| #121のISR間隔・失敗/0件時・#128のページ件数/URL | 更新頻度と運用許容時間を確認して値を決める。本番鍵欠落をモックで隠してよいかも確認 | #136/#121前 |
| #122のCSP方式と静的生成/ISRの整合 | Nextの現行構成とBotIDで検証してからnonceの採否を判断 | #137/#122前 |
| #132の抑制期間・状態保存方式 | PII非保存と成立する方式を別途比較し、期間を数値で合意 | #146/#132前 |
| #133の変数名・環境・Firewall | 候補: NOTION_TOKEN・CONTACT_NOTION_DB_ID・NEWS_NOTION_DB_ID・SLACK_WEBHOOK_URL・SMTP_USER・SMTP_APP_PASSWORD・CONTACT_FROM・既定のCONTACT_SEND_ENABLED。全て提案。Previewはモック/送信無効、本番資格情報は配らない。CONTACT_TOの廃止要否を#40と調整 | 取得層/送り先の契約確定前、実設定は#133 |
| #123の不足シナリオと方式対応 | 別シナリオIssueの先行登録・マージを推奨 | #123前 |
| #129の完了状態の検査方式 | Previewの無効設定を維持しモック検証と分ける | #143前 |
| privacy公開と仮原稿/料金/日付 | 専門家確認前にmainへ入れると公開される。#127のマージ可能時点とM3確認の境界を明示し、未承認文面を公開しない。料金はデザインの仮値を維持 | #141/#127前、M3公開前 |
| 外部DB項目・固定返信文など、Issueに全文がないPRD情報 | 承認済みPRDの必要部分を参照可能な共有場所へ明示してから実装。AIは文言やDB schemaを創作しない | #120/#130/#132の実装前 |
| #151変更、Dependabot/共通ファイルの合流順、送り先結線担当 | head差分を再確認し、所有者と順序を各Issue/PRに記録 | 各着手前 |

検証は各IssueでAGENTS.mdの5コマンドを個別実行し、対象SHA・exit code・シナリオ/目視・必要な人の承認をPRに残す。本計画自体は2文書だけの変更であり、既存コードの検証結果は本PRに記録する。M2各実装の合格を先取りしない。
