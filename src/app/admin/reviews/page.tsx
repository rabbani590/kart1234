import type { Metadata } from "next";
import { ReviewsAdmin } from "@/components/admin/ReviewsAdmin";

export const metadata: Metadata = { title: "Ratings" };

export default function AdminRatingsPage() {
  return <ReviewsAdmin />;
}
