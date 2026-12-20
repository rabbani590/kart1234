import Link from "next/link";
import { T } from "@/components/i18n/T";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="text-7xl">🥕</div>
      <h1 className="mt-4 text-2xl font-extrabold">
        <T>Page not found</T>
      </h1>
      <p className="mt-1 text-kart-muted">
        <T>{"This aisle is empty. Let's get you back to shopping."}</T>
      </p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
      >
        <T>Go to home</T>
      </Link>
    </div>
  );
}
