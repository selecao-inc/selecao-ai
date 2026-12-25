import { ContactProvider } from "./state";

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <ContactProvider>{children}</ContactProvider>;
}
