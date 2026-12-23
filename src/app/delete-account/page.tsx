import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { Loading } from "@/components/account/ui";
import { PageTitle } from "@/components/content/PageTitle";
import { T } from "@/components/i18n/T";

// Public page that Google Play asks for: customers can delete their account without the app.
export const metadata: Metadata = {
  title: "Delete your Pakkinti Basket account",
  description: "How to delete your Pakkinti Basket account and what happens to your data.",
};

const LISTS = [
  {
    title: "What is deleted",
    items: [
      "Your name, mobile number, email and saved addresses",
      "Your Pakkinti wallet and its history. Any money left in it is lost.",
      "Your khata, regular list and notifications",
      "Your food needs and family plates on this phone, and the gym you joined",
      "Your place in a family account. If you are the owner, the family account closes for everyone.",
    ],
  },
  {
    title: "What we keep",
    items: ["Records of past orders (items, amounts and dates), because the store needs them for its accounts. Your name, phone number and address are removed from them."],
  },
  {
    title: "Before you delete",
    items: ["Wait until any order on the way is delivered or cancelled.", "Pay any money due on your khata."],
  },
  {
    title: "Riders, stores and restaurants",
    items: [
      "Log in to the Pakkinti Basket Partner app, on your phone or at www.pakkintibasket.in/partner. Riders open Profile and stores open More. Then press Delete my account.",
      "We settle the money with you first, then delete your login, name, phone number, papers and bank details within 30 days.",
      "Records of past orders and payments stay without your personal details, because the accounts need them. Backups can still hold your details for about two months.",
      "Can't log in? Call or email us from the help page.",
    ],
  },
];

export default function DeleteAccountPage() {
  return (
    <div className="mx-auto max-w-2xl pb-8">
      <PageTitle title="Delete your Pakkinti Basket account" sub="Your account is deleted as soon as you confirm. This can't be undone." />
      <Suspense fallback={<Loading />}>
        <DeleteAccount />
      </Suspense>
      {LISTS.map((l) => (
        <section key={l.title} className="mt-6">
          <h2 className="mb-2 text-lg font-bold">
            <T>{l.title}</T>
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-kart-ink/85">
            {l.items.map((i) => (
              <li key={i}>
                <T>{i}</T>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-6 flex gap-5 font-semibold text-kart-green-dark">
        <Link href="/privacy" className="hover:underline"><T>Privacy policy</T></Link>
        <Link href="/help" className="hover:underline"><T>Need help?</T></Link>
      </p>
    </div>
  );
}
