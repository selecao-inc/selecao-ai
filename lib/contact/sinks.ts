import type { ContactSubmission } from "./schema";

export type ContactRegistration = { url: string };
export type ContactSinks = {
  notion: (submission: ContactSubmission) => Promise<ContactRegistration>;
  slack: (submission: ContactSubmission, registration: ContactRegistration) => Promise<void>;
  mail: (submission: ContactSubmission) => Promise<void>;
};

// 送信無効・Preview で使う。誤って呼ばれても架空の登録成功を返さない。
const unavailable = async (): Promise<never> => { throw new Error("送り先が未接続です"); };
export const unavailableSinks: ContactSinks = { notion: unavailable, slack: unavailable, mail: unavailable };

// テスト専用。受け取った入力は保持せず、実ルートからも使わない。
export function createMockContactSinks(): ContactSinks {
  return {
    notion: async () => ({ url: "https://www.notion.so/mock-contact" }),
    slack: async () => {},
    mail: async () => {},
  };
}
