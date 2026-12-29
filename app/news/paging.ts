/** 一覧の1ページの件数（Issue #121 の大野の決定） */
export const PER_PAGE = 10;

/**
 * ?page= の値を検証してページを切り出す。2ページ目以降は /news?page=2 の形（Issue #121 の決定）。
 * 指定なしは1ページ目。数字でない・1未満・最終ページより後は null（呼び出し側で 404 の画面にする）。
 * 0件のときは1ページ目だけを空で返す（「お知らせはまだありません」を出すため）。
 */
export function paginate<T>(items: readonly T[], raw: string | string[] | undefined) {
  const total = Math.max(1, Math.ceil(items.length / PER_PAGE));
  if (Array.isArray(raw)) return null;
  const page = raw === undefined ? 1 : /^[1-9]\d*$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(page) || page > total) return null;
  return { page, total, items: items.slice((page - 1) * PER_PAGE, page * PER_PAGE) };
}

/** 1ページ目は /news、2ページ目以降は /news?page=N */
export const pageHref = (page: number) => (page === 1 ? "/news" : `/news?page=${page}`);
