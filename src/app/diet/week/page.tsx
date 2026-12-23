import type { Metadata } from "next";
import { WeekBasket } from "@/components/diet/WeekBasket";
import { PageTitle } from "@/components/content/PageTitle";
import { Trail } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Weekly diet basket",
  description: "Seven days of Telugu meals for your goal and budget, with one shopping list.",
};

export default function Page() {
  return (
    <>
      <Trail steps={[["Food for your needs", "/diet"], ["Weekly diet basket", "/diet/week"]]} />
      <PageTitle title="Weekly diet basket" sub="Choose a goal and a budget. Get 7 days of Telugu meals and the shopping list." />
      <WeekBasket />
    </>
  );
}
