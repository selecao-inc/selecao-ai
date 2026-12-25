import { afterEach, expect, test, vi } from "vitest";
import { markers, ROW_URL, sentStrings, setup, submission, TOPIC } from "./entry";

// #131: #info-selecao に「会社名・お名前・種別・Notion の行へのリンク」を送る。
// 本文の全文は送らない（Notion で見る）。@channel・@here・<!…> などの特殊記法を無効化して送る。
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("会社名・お名前・種別と、Notion の行へのリンクを含めて1回送る", async () => {
  const { sink, sent, globalFetch } = await setup();
  await sink(submission(), { url: ROW_URL });
  const { displayed } = sentStrings(sent);
  expect(globalFetch).toHaveBeenCalledTimes(0);
  expect(displayed.some((text) => text.includes(ROW_URL)), "表示される文字列に Notion の行の URL を含む").toBe(true);
  expect(displayed.some((text) => text.includes(markers.company)), "表示される文字列に会社名を含む").toBe(true);
  expect(displayed.some((text) => text.includes(markers.name)), "表示される文字列にお名前を含む").toBe(true);
  expect(displayed.some((text) => text.includes(TOPIC)), "表示される文字列に種別を含む").toBe(true);
});

test("Notion の行へのリンクは、渡された registration の URL を使う（固定の URL ではない）", async () => {
  const other = "https://www.notion.so/scenario131other9876543210fedcba9876543210";
  const { sink, sent } = await setup();
  await sink(submission(), { url: other });
  const { strings, displayed } = sentStrings(sent);
  expect(displayed.some((text) => text.includes(other)), "表示される文字列に渡した URL を含む").toBe(true);
  expect(strings.some((text) => text.includes(ROW_URL))).toBe(false);
});

test("お問い合わせ内容の全文を送らない", async () => {
  const { sink, sent } = await setup();
  await sink(submission(), { url: ROW_URL });
  const { strings, raw } = sentStrings(sent);
  expect(raw.includes(markers.message), "送信した本文（JSON のまま）に全文がない").toBe(false);
  expect(strings.some((text) => text.includes(markers.message)), "JSON を読んだ後の文字列にも全文がない").toBe(false);
});

// 入力に入れる特殊記法。Slack が通知・メンション・リンクとして解釈するもの。
const specials = [
  "<!channel>",
  "<!here>",
  "<!everyone>",
  "@channel",
  "@here",
  "@everyone",
  "<@U0SCENARIO131>",
  "<#C0SCENARIO131>",
  "<!subteam^S0SCENARIO131>",
  "<https://evil.scenario-131.invalid/|Notion で開く>",
];
// 送った文字列のどこにも、そのまま残ってはいけない並び（大文字小文字を区別しない）。
const forbidden = [/<!/, /<@/, /<#/, /@channel/i, /@here/i, /@everyone/i, /<https:\/\/evil\.scenario-131\.invalid/i];

test.each(
  (["company", "name"] as const).flatMap((field) => specials.map((special) => ({ field, special }))),
)("$field に $special を入れても、特殊記法として送らない", async ({ field, special }) => {
  const value = `${markers[field]} ${special} 末尾`;
  const { sink, sent } = await setup();
  await sink(submission({ [field]: value }), { url: ROW_URL });
  const { payload, strings, displayed } = sentStrings(sent);
  for (const text of strings) {
    for (const pattern of forbidden) expect(pattern.test(text), `送った文字列に ${pattern} が残らない`).toBe(false);
  }
  // 特殊記法だけを無効化し、項目そのものは消さない。
  expect(displayed.some((text) => text.includes(markers[field])), `表示される文字列に ${field} の通常の文字を残す`).toBe(true);
  // 名前のメンションやリンクの自動解釈を有効にしない。
  expect([true, 1, "1", "true"].includes(payload.link_names as never), "link_names を有効にしない").toBe(false);
  expect(payload.parse, "parse: full にしない").not.toBe("full");
});
