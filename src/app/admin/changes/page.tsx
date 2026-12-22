import type { Metadata } from "next";
import { ChangeLog } from "@/components/admin/ChangeLog";

export const metadata: Metadata = { title: "Change log" };

export default function AdminChangesPage() {
  return <ChangeLog />;
}
