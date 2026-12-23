import type { Metadata } from "next";
import { PageTitle } from "@/components/content/PageTitle";
import { RunningLowView } from "@/components/running-low/RunningLowView";

export const metadata: Metadata = { title: "Running low?", robots: { index: false } };

export default function RunningLowPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Running low?" sub="We learn from your past orders and tell you before things finish at home." />
      <RunningLowView />
    </div>
  );
}
