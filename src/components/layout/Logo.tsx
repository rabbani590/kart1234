import Link from "next/link";

/** The basket mark from brand/mark.svg, drawn in the text colour. */
export function LogoMark({ className = "size-7", bars }: { className?: string; bars: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M25 44 L50 20 L75 44" strokeWidth="9" />
      <path d="M14 48 H86 L78 77 Q76.5 82 71 82 H29 Q23.5 82 22 77 Z" fill="currentColor" strokeWidth="6" />
      <path d="M38 58 V71 M50 58 V71 M62 58 V71" className={bars} strokeWidth="5.5" />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Pakkinti Basket home"
      className={`flex shrink-0 items-center gap-2 font-extrabold tracking-tight ${inverted ? "text-white" : "text-kart-green"}`}
    >
      <span
        className={`grid h-[38px] w-[38px] place-items-center rounded-[11px] ${
          inverted ? "bg-white text-kart-green-deep" : "bg-kart-green text-white"
        }`}
      >
        <LogoMark bars={inverted ? "stroke-white" : "stroke-kart-green"} />
      </span>
      <span className="text-[17px] leading-[1.05] sm:text-[19px]">
        Pakkinti
        <br />
        Basket
      </span>
    </Link>
  );
}
