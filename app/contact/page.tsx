import { Suspense } from "react";
import { ContactForm } from "./form";
import { ContactHeading } from "./parts";

export default function ContactPage() {
  return <main><ContactHeading step={1} /><Suspense><ContactForm /></Suspense></main>;
}
