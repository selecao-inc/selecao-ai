// #42 の入力の形（本 PR で提案する入口の契約。JSON のキー名を固定する）。
// Preview 型からも読むので、import を持たせない（Playwright が CommonJS として変換するため）。
//
// 漏えいの検査に使う目印。応答・ログにこれらの文字列が1つでも現れたら不合格にする。
export const markers = {
  name: "山田シナリオ五十",
  email: "scenario-50-marker@example.com",
  phone: "03-5050-5050",
  company: "株式会社シナリオ五十",
  website: "https://scenario-50-marker.example.com/",
  message: "シナリオ本文マーカー五十",
} as const;

export function validInput(): Record<string, unknown> {
  return {
    name: markers.name,
    email: markers.email,
    phone: markers.phone,
    company: markers.company,
    website: markers.website,
    message: markers.message,
    privacyConsent: true,
    // ハニーポット。人が操作する画面では常に空。
    honeypot: "",
  };
}
