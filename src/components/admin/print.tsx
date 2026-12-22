"use client";

import type { ReactNode } from "react";
import { rupee } from "@/lib/format";

export const STORE = {
  name: "Pakkinti Basket",
  branch: "Pakkinti Basket Vuyyuru store",
  address: "Main Road, Vuyyuru, Andhra Pradesh 521165",
};

// Wraps what should come out of the printer; everything else on screen is hidden when printing.
export function Printable({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`admin-print ${className}`}>{children}</div>;
}

export function PrintButton({ label = "🖨 Print" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="h-10 rounded-lg bg-kart-green px-4 text-sm font-bold text-white hover:bg-kart-green-dark print:hidden"
    >
      {label}
    </button>
  );
}

export type ReceiptLine = { key: string | number; name: string; unit: string; qty: number; price: number; mrp: number };

// A bill sized for both A4 and 80 mm receipt printers.
export function Receipt({
  title,
  number,
  at,
  lines,
  rows,
  total,
  saved,
  payment,
  to,
}: {
  title: string;
  number: string;
  at: number;
  lines: ReceiptLine[];
  rows: [string, string][]; // extra bill rows, e.g. delivery fee
  total: number;
  saved: number;
  payment: string;
  to?: string;
}) {
  return (
    <div className="mx-auto max-w-[420px] bg-white p-5 font-mono text-[13px] leading-snug text-black">
      <div className="text-center">
        <p className="font-sans text-2xl font-extrabold text-kart-green print:text-black">{STORE.name}</p>
        <p>{STORE.branch}</p>
        <p>{STORE.address}</p>
        <p className="mt-2 font-bold tracking-wide uppercase">{title}</p>
      </div>
      <div className="mt-3 flex justify-between border-t border-dashed border-black pt-2">
        <span>No: {number}</span>
        <span>{new Date(at).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
      </div>
      {to && <p className="mt-1">To: {to}</p>}
      <table className="mt-2 w-full border-y border-dashed border-black">
        <thead>
          <tr className="text-left">
            <th className="py-1 font-bold">Item</th>
            <th className="py-1 text-right font-bold">Qty</th>
            <th className="py-1 text-right font-bold">Rate</th>
            <th className="py-1 text-right font-bold">Amt</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.key} className="align-top">
              <td className="py-0.5 pr-1">
                {l.name}
                <span className="block text-[11px]">
                  {l.unit}
                  {l.mrp > l.price && ` · MRP ${rupee(l.mrp)}`}
                </span>
              </td>
              <td className="py-0.5 text-right">{l.qty}</td>
              <td className="py-0.5 text-right">{l.price}</td>
              <td className="py-0.5 text-right">{l.price * l.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-2 space-y-0.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-dashed border-black pt-1 text-base font-bold">
          <dt>TOTAL</dt>
          <dd>{rupee(total)}</dd>
        </div>
      </dl>
      <p className="mt-1">Paid by: {payment}</p>
      {saved > 0 && <p className="mt-2 text-center font-bold">You saved {rupee(saved)} today!</p>}
      <p className="mt-3 text-center">Thank you for shopping with Pakkinti Basket</p>
      <p className="text-center text-[11px]">Prices include all taxes</p>
    </div>
  );
}
