"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { bodyClass, ContactHeading, ContactSteps } from "../parts";
import { useContact } from "../state";

export default function ThanksPage() {
  const { sent } = useContact();
  const router = useRouter();
  // 直アクセスや再読み込みでは成功の証拠がないので、完了を表示しない。
  useEffect(() => { if (!sent) router.replace("/contact"); }, [sent, router]);
  if (!sent) return null;
  return <main><ContactHeading step={3} /><section className={bodyClass}>
    <ContactSteps step={3} />
    <div className="flex flex-col gap-4 rounded-panel border border-primary p-10">
      <span aria-hidden="true" className="inline-flex size-14 items-center justify-center rounded-pill bg-primary text-[26px] text-on-primary">✓</span>
      <p className="m-0 text-h3 leading-heading font-bold">ありがとうございます。内容を確認のうえ、ご連絡します。</p>
      <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-ink-2"><li>2営業日以内を目安に、担当者よりご連絡します</li><li>ご入力のメールアドレスに、受付のお知らせを自動でお送りしました</li><li>受付メールが届かない場合は、迷惑メールフォルダもご確認ください</li></ul>
    </div>
    <div className="flex flex-wrap gap-3"><Button href="/" className="max-w-80 flex-[1_1_220px] sp:max-w-none">トップへ戻る</Button><Button href="/services" variant="secondary" className="max-w-80 flex-[1_1_220px] sp:max-w-none">サービスを見る</Button></div>
  </section></main>;
}
