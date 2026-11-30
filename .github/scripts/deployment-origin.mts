// Playwright が CommonJS として読む共通 fixture からも使うため、依存・import.meta・トップレベル await を持たせない。
export function deploymentOrigin(url: string): string {
  const u = new URL(url);
  if (u.protocol !== "https:" || u.username || u.password || u.port ||
      !/^[a-z0-9-]+\.vercel\.app$/.test(u.hostname) || u.pathname !== "/" || u.search || u.hash) {
    throw new Error("deployment URL が不正です");
  }
  return u.origin;
}
