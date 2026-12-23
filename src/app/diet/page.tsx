import type { Metadata } from "next";
import { DietHome } from "@/components/diet/DietHome";
import { PageTitle } from "@/components/content/PageTitle";
import { Trail } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Food for your needs",
  description: "Pick your food needs and see which groceries fit, going only by the facts on the packet.",
};

export default function Page() {
  return (
    <>
      <Trail steps={[["Food for your needs", "/diet"]]} />
      <PageTitle title="Food for your needs" sub="Low sugar, low salt, vegetarian, Jain or no peanuts, going by the packet." />
      <DietHome />
    </>
  );
}
