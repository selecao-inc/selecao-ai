import { expect, test } from "vitest";
import { getConsults, getServices, getTags, loadFunction, type Consult, type Service, type Tag } from "./entry";

type Raw = { services: Service[]; tags: Tag[]; consults: Consult[] };

// ビルド時の検証（#120: zod で検証し、型不正・ID 重複・存在しないタグ参照はビルドを失敗させる）を、
// 取得関数と同じ検証を行う parseContent で確かめる。実データを複製して1か所だけ壊し、
// 壊す前のデータが通ることも同じ検査の中で確かめて、常に失敗する実装を合格にしない。
async function prepare() {
  const parseContent = await loadFunction("lib/content/index.ts", "parseContent");
  const raw: Raw = structuredClone({ services: await getServices(), tags: await getTags(), consults: await getConsults() });
  const run = (data: Raw) => Promise.resolve().then(() => parseContent(data));
  // 正常時の戻り値は契約に含めない。例外にならないことだけを確かめる。
  const accepted = await run(structuredClone(raw)).then(() => true, () => false);
  expect(accepted, "壊す前の実データは検証を通る").toBe(true);
  return { raw, run };
}

test("型が不正なデータで失敗する", async () => {
  const { raw, run } = await prepare();
  (raw.services[0] as { name: unknown }).name = 123;
  await expect(run(raw)).rejects.toThrow();
});

// 重複は、件数（サービス6件・タグ8件）を変えず、参照も有効なまま作る。件数や参照切れの検査で
// 代わりに失敗して、重複の検査が無い実装を見逃さないため。2件目の ID を1件目と同じにし、
// 2件目を指していた参照を1件目の ID に付け替える。
test("サービスの ID が重複したデータで失敗する", async () => {
  const { raw, run } = await prepare();
  const [first, second] = raw.services;
  for (const tag of raw.tags) if (tag.service === second.id) tag.service = first.id;
  second.id = first.id;
  await expect(run(raw)).rejects.toThrow();
});

test("ご相談の ID が重複したデータで失敗する", async () => {
  const { raw, run } = await prepare();
  raw.consults[1].id = raw.consults[0].id;
  await expect(run(raw)).rejects.toThrow();
});

test("タグの ID が重複したデータで失敗する", async () => {
  const { raw, run } = await prepare();
  const [first, second] = raw.tags;
  for (const consult of raw.consults) if (consult.tag === second.id) consult.tag = first.id;
  second.id = first.id;
  await expect(run(raw)).rejects.toThrow();
});

test("存在しないタグを参照するご相談があると失敗する", async () => {
  const { raw, run } = await prepare();
  raw.consults[0].tag = "scenario-missing-tag";
  await expect(run(raw)).rejects.toThrow();
});
