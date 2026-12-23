import type { Metadata } from "next";
import { GoogleReturn } from "@/components/auth/GoogleReturn";

export const metadata: Metadata = { title: "Log in", robots: { index: false }, referrer: "no-referrer" };

export default function GoogleLoginPage() {
  return <GoogleReturn />;
}
