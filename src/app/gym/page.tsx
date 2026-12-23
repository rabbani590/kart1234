import type { Metadata } from "next";
import { GymHome } from "@/components/gym/GymHome";
import { PageTitle } from "@/components/content/PageTitle";
import { Trail } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Gym food",
  description: "Protein per ₹10 for eggs, soya, chana and paneer, and ready gym packs, delivered in Vuyyuru.",
};

export default function Page() {
  return (
    <>
      <Trail steps={[["Gym food", "/gym"]]} />
      <PageTitle title="Gym food" sub="Cheapest protein, ready packs and group prices for gym members." />
      <GymHome />
    </>
  );
}
