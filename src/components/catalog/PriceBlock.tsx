import { rupee } from "@/lib/format";

export function PriceBlock({ price, mrp, large = false }: { price: number; mrp: number; large?: boolean }) {
  return (
    <div className="leading-tight">
      <b className={`block ${large ? "text-2xl" : "text-[15px]"}`}>{rupee(price)}</b>
      {mrp > price && (
        <s className={`text-kart-muted ${large ? "text-base" : "text-xs"}`}>MRP {rupee(mrp)}</s>
      )}
    </div>
  );
}
