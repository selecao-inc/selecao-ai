/**
 * 公開日を JST の暦日で「YYYY.MM.DD」にする（docs/design/canvas/News.dc.html の日付の形）。
 * NewsItem.date は +09:00 付きだが、どの時差で来ても JST の暦日になるよう、時刻に直してから 9 時間ずらして読む。
 * 読めない値は空文字にする（取得層の toMeta で弾かれるので、通常は来ない）。
 */
export function formatNewsDate(date: string): string {
  const time = Date.parse(date);
  if (!Number.isFinite(time)) return "";
  return new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10).replaceAll("-", ".");
}
