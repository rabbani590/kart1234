import type { Metadata } from "next";
import { AccountHome } from "@/components/account/AccountHome";

export const metadata: Metadata = { title: "My Account" };

export default function AccountPage() {
  return <AccountHome />;
}
