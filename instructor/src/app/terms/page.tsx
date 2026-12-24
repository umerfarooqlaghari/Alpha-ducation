import type { Metadata } from "next";
import { INSTRUCTOR_SHARE } from "@/lib/terms";

export const metadata: Metadata = { title: "Instructor terms" };

// Changing what this page says means a new TERMS_VERSION, here and in the API.
const sections: [title: string, paragraphs: string[]][] = [
  ["Who this is between", [
    "These terms are between you and Alpha Software Development Limited, which runs Edlumio (“we”). Our address is Office 20713, 182-184 High Street North, East Ham, London E6 2JA, United Kingdom. You can reach us at info@alpha-devs.cloud.",
    "You accept them when you tick the box to start teaching or to send a course for review. You must be at least 18 and able to make a contract.",
  ]],
  ["Your courses stay yours", [
    "You keep all rights to what you make. You give us permission to host your courses, show them, sell them, and use their title, description and short extracts to promote them, anywhere in the world, for as long as they are on Edlumio.",
    "This permission isn’t exclusive, so you can also sell the same course somewhere else.",
  ]],
  ["What you promise", [
    "You made the material yourself, or you have the right to sell it. That includes pictures, music, video and code from other people.",
    "Your courses are accurate as far as you know, and contain nothing unlawful, hateful, sexually explicit or misleading. You don’t promise students results that you can’t back up.",
    "If someone makes a claim against us because you broke these promises, you cover the reasonable cost of it.",
  ]],
  ["Review", [
    "We review every course before the public can see it, and every later change to it. We may ask for changes or turn a course down, and we tell you why.",
    "We can take a course down if it breaks these terms, if someone makes a credible claim to own it, or if the law requires it.",
    "Our review isn’t a check of every fact, and you stay responsible for what you teach.",
  ]],
  ["Price and your share", [
    "You set the price of each course in US dollars, or make it free. We sell it to students and take the payment.",
    `You get ${INSTRUCTOR_SHARE}% of the net amount of each sale, and we keep ${100 - INSTRUCTOR_SHARE}%. The net amount is what the student paid, minus sales tax or VAT, the payment company’s fees, and refunds.`,
    "We keep a record of your share from the first sale. We pay it by the end of the following month, to an account in your name that we can send money to. The company that receives your money may charge its own fees.",
    "If a sale is refunded or the bank takes it back after we paid you, we take your share of it off your next payment.",
    "You pay your own taxes on what you earn.",
  ]],
  ["Your students", [
    "Use what you learn about students only to teach them. Don’t send them advertising, sell their details or ask them to pay you outside Edlumio for a course that is on it.",
  ]],
  ["Leaving", [
    "You can delete a course or stop teaching at any time. Students who already bought a course keep access to it, so we may keep a copy for them.",
    "We still pay your share of sales made before you leave.",
  ]],
  ["Changes to these terms", [
    "If we change these terms, we ask you to accept the new ones before you next send a course for review. A change to your share only counts for sales made after you accept it.",
  ]],
  ["The rest", [
    "You work for yourself, not for us. Nothing here limits responsibility that the law doesn’t allow us to limit.",
    "The law of England and Wales applies, and its courts settle disputes. If you live somewhere whose law gives you rights that a contract can’t remove, you keep them.",
  ]],
];

export default function TermsPage() {
  return (
    <div className="bg-white">
      <article className="page flex flex-col gap-9">
        <header className="flex flex-col gap-2">
          <h1>Instructor terms</h1>
          <p className="text-muted">From 24 December 2026</p>
        </header>
        <p className="max-w-[68ch] rounded-xl bg-peach p-6 text-lg">
          In short: your course stays yours, you set the price, you get {INSTRUCTOR_SHARE}% of what it earns after tax, card
          fees and refunds, and we review every course before it goes public.
        </p>
        {sections.map(([title, paragraphs], i) => (
          <section key={title} className="flex max-w-[68ch] flex-col gap-3">
            <h2>
              {i + 1}. {title}
            </h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
