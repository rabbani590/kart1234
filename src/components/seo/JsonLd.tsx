import { SITE_URL } from "@/lib/site";

/** Facts about the page in the form search engines read (schema.org). Put only real, visible facts in it. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }}
    />
  );
}

/** Where the page sits in the site: Google shows it above the title. Give names and paths from the home page down. */
export function Trail({ steps }: { steps: [name: string, path: string][] }) {
  return (
    <JsonLd
      data={{
        "@type": "BreadcrumbList",
        itemListElement: [["Home", ""], ...steps].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
      }}
    />
  );
}

/** Customers' real ratings, or nothing while there are none. */
export const starsFact = (s?: { rating: number; ratingCount: number }) =>
  s?.ratingCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: s.rating, ratingCount: s.ratingCount } } : {};
