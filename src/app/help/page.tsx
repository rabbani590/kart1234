import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/content/PageTitle";
import { getFaqSections } from "@/lib/api-extras";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/data/help";

export const metadata: Metadata = { title: "Help & FAQs" };

export default async function HelpPage() {
  const sections = await getFaqSections();
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="How can we help?" sub="Answers to common questions, or reach our support team any time from 6 AM to midnight." />

      <nav aria-label="FAQ topics" className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-2xl bg-kart-offwhite p-3 text-center hover:bg-kart-mint">
            <span className="block text-2xl" aria-hidden>{s.icon}</span>
            <span className="mt-1 block text-sm font-semibold">{s.title}</span>
          </a>
        ))}
      </nav>

      {sections.map((s) => (
        <section key={s.id} id={s.id} className="mb-6 scroll-mt-24">
          <h2 className="mb-2 text-lg font-bold">{s.title}</h2>
          <div className="overflow-hidden rounded-2xl border border-kart-line">
            {s.faqs.map((f) => (
              <details key={f.q} className="group border-b border-kart-line last:border-b-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-semibold hover:bg-kart-offwhite [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-kart-green transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="px-4 pb-4 text-[15px] leading-relaxed text-kart-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section id="contact" className="scroll-mt-24 rounded-3xl bg-kart-green-deep p-6 text-white">
        <h2 className="text-xl font-extrabold">Still need help?</h2>
        <p className="mt-1 text-[#BFE6CF]">For an order issue, have your order ID handy. It&apos;s on the <Link href="/account/orders" className="underline">My orders</Link> page.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={`tel:${SUPPORT_PHONE.replace(/\s/g, "")}`} className="rounded-xl bg-white px-4 py-2.5 font-bold text-kart-green-deep hover:bg-kart-mint">📞 {SUPPORT_PHONE}</a>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="rounded-xl border border-white/40 px-4 py-2.5 font-bold hover:bg-white/10">✉️ {SUPPORT_EMAIL}</a>
        </div>
      </section>
    </div>
  );
}
