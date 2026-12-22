import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/content/PageTitle";
import { InviteView } from "@/components/promotions/InviteView";

export const metadata: Metadata = { title: "Invite friends", robots: { index: false } };

export default function InvitePage() {
  return (
    <div className="mx-auto max-w-2xl md:mx-0">
      <PageTitle title="Invite friends" />
      <Suspense>
        <InviteView />
      </Suspense>
    </div>
  );
}
