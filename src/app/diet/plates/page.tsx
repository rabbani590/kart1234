import type { Metadata } from "next";
import { FamilyPlates } from "@/components/diet/FamilyPlates";
import { PageTitle } from "@/components/content/PageTitle";
import { Trail } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Family plates",
  description: "Choose dishes for each person in the family and get everything in one grocery order.",
};

export default function Page() {
  return (
    <>
      <Trail steps={[["Food for your needs", "/diet"], ["Family plates", "/diet/plates"]]} />
      <PageTitle title="Family plates" sub="Food for a parent, a child and a gym-goer in one order." />
      <FamilyPlates />
    </>
  );
}
