import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="text-7xl">🥕</div>
      <h1 className="mt-4 text-2xl font-extrabold">Page not found</h1>
      <p className="mt-1 text-kart-muted">This aisle is empty. LetLet's get you backapos;s get you back to shopping.</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
      >
        Go to home
      </Link>
    </div>
  );
}
