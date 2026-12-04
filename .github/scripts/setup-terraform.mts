import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { TERRAFORM_VERSION } from "./terraform-scenario.mts";

// HashiCorp の 1.16.6 SHA256SUMS を確認して固定。更新は infra の版と一緒にレビューする。
const hashes: Record<string, string> = {
  linux_amd64: "38034b38d03096399a7a1264a14561a8029b2b496fd1f169452656e53968f1b7",
  darwin_arm64: "85e1bc78ab45bdc5f82a7bac3929e37d072834a584d22583a2498dc67bb624cd",
};

export async function setupTerraform(destination: string): Promise<string> {
  const platform = `${process.platform}_${process.arch === "x64" ? "amd64" : process.arch}`;
  const expected = hashes[platform];
  if (!expected) throw new Error("Terraform の検証値が未登録の platform です");
  mkdirSync(destination, { recursive: true });
  const response = await fetch(`https://releases.hashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_${platform}.zip`,
    { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error("Terraform を取得できません");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== expected) throw new Error("Terraform の SHA256 が一致しません");
  const archive = join(destination, "terraform.zip");
  writeFileSync(archive, bytes);
  try {
    const result = spawnSync("unzip", ["-oq", archive, "terraform", "-d", destination], { timeout: 10_000, stdio: "ignore" });
    if (result.error || result.status !== 0) throw new Error("Terraform を展開できません");
  } finally { rmSync(archive); }
  return resolve(destination, "terraform");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { console.log(await setupTerraform(resolve(process.argv[2]))); }
  catch { console.error("Terraform の固定版の準備に失敗しました"); process.exitCode = 1; }
}
