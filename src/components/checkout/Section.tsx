import { T } from "@/components/i18n/T";

export function Section({
  step,
  title,
  done,
  summary,
  children,
}: {
  step: number;
  title: string;
  done?: boolean;
  summary?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-white p-4 shadow-kart sm:p-5">
      <header className="mb-3 flex items-center gap-3">
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${
            done ? "bg-kart-green text-white" : "bg-kart-mint text-kart-green-dark"
          }`}
        >
          {done ? "✓" : step}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold">
            <T>{title}</T>
          </h2>
          {summary && <p className="truncate text-sm text-kart-muted">{summary}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export function Choice({
  selected,
  onSelect,
  children,
  className = "",
}: {
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`rounded-2xl border-[1.5px] p-3 text-left transition-colors ${
        selected ? "border-kart-green bg-kart-mint" : "border-kart-line bg-white hover:border-kart-green/50"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export const inputCls =
  "w-full rounded-xl border-[1.5px] border-kart-line bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-kart-muted/70 focus:border-kart-green";
