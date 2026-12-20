import { PageTitle } from "@/components/content/PageTitle";
import { T } from "@/components/i18n/T";

export type LegalSection = { heading: string; body: string[] };

// Shared layout for terms, privacy and refunds.
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  return (
    <article className="mx-auto max-w-3xl">
      <PageTitle title={title} sub={`Last updated ${updated}`} />
      <p className="mb-6 rounded-2xl bg-kart-mint p-4 text-[15px] leading-relaxed">
        <T>{intro}</T>
      </p>
      {sections.map((s, i) => (
        <section key={s.heading} className="mb-6">
          <h2 className="mb-2 text-lg font-bold">
            {i + 1}. <T>{s.heading}</T>
          </h2>
          {s.body.map((p) => (
            <p key={p} className="mb-2 text-[15px] leading-relaxed text-kart-ink/85">
              <T>{p}</T>
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
