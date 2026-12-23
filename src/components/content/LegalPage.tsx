import type { ReactNode } from "react";
import { PageTitle } from "@/components/content/PageTitle";
import { T } from "@/components/i18n/T";
import { CONTACT_PHONE, SUPPORT_EMAIL } from "@/lib/data/help";

export type LegalSection = { heading: string; body: ReactNode[] };

const linkCls = "font-bold text-kart-green-dark hover:underline";
const CONTACT: LegalSection = {
  heading: "Contact us",
  body: [
    "For any question or complaint about your order, a payment, a refund or your data, call or email us.",
    <span key="phone"><T>Phone</T>: <a href={`tel:${CONTACT_PHONE.replace(/ /g, "")}`} className={linkCls}>{CONTACT_PHONE}</a></span>,
    <span key="email"><T>Email</T>: <a href={`mailto:${SUPPORT_EMAIL}`} className={`${linkCls} break-all`}>{SUPPORT_EMAIL}</a></span>,
  ],
};

// Shared layout for terms, privacy, refunds and delivery. Each one ends with how to reach us.
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  return (
    <article className="mx-auto max-w-3xl">
      <PageTitle title={title} sub={`Last updated ${updated}`} />
      <p className="mb-6 rounded-2xl bg-kart-mint p-4 text-[15px] leading-relaxed">
        <T>{intro}</T>
      </p>
      {[...sections, CONTACT].map((s, i) => (
        <section key={s.heading} className="mb-6">
          <h2 className="mb-2 text-lg font-bold">
            {i + 1}. <T>{s.heading}</T>
          </h2>
          {s.body.map((p, n) => (
            <p key={n} className="mb-2 text-[15px] leading-relaxed text-kart-ink/85">
              {typeof p === "string" ? <T>{p}</T> : p}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
