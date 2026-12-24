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
  await expect(run(structuredClone(raw)), "壊す前の実データは検証を通る").resolves.toBeDefined();
  return { raw, run };
}

test("型が不正なデータで失敗する", async () => {
  const { raw, run } = await prepare();
  (raw.services[0] as { name: unknown }).name = 123;
  await expect(run(raw)).rejects.toThrow();
});

// サービス・タグは ID を付け替えると参照切れでも失敗してしまうため、既存の項目の複製を足して重複だけを作る。
test("サービスの ID が重複したデータで失敗する", async () => {
  const { raw, run } = await prepare();
  raw.services.push({ ...raw.services[0], name: "重複したサービス" });
  await expect(run(raw)).rejects.toThrow();
});

test("ご相談の ID が重複したデータで失敗する", async () => {
  const { raw, run } = await prepare();
  raw.consults[1].id = raw.consults[0].id;
  await expect(run(raw)).rejects.toThrow();
});

test("タグの ID が重複したデータで失敗する", async () => {
  const { raw, run } = await prepare();
  raw.tags.push({ ...raw.tags[0], label: "重複したタグ" });
  await expect(run(raw)).rejects.toThrow();
});

test("存在しないタグを参照するご相談があると失敗する", async () => {
  const { raw, run } = await prepare();
  raw.consults[0].tag = "scenario-missing-tag";
  await expect(run(raw)).rejects.toThrow();
});
