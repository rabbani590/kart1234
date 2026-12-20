import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchResults } from "@/components/catalog/SearchResults";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-kart-muted">Loading…</p>}>
      <SearchResults />
    </Suspense>
  );
}
