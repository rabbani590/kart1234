import Link from "next/link";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Kart home"
      className={`flex items-center gap-2 text-[28px] font-extrabold tracking-tighter ${
        inverted ? "text-white" : "text-kart-green"
      }`}
    >
      <span
        className={`grid h-[38px] w-[38px] place-items-center rounded-[11px] text-xl ${
          inverted ? "bg-white text-kart-green-deep" : "bg-kart-green text-white"
        }`}
      >
        k
      </span>
      kart
    </Link>
  );
}
