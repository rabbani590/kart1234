// The exact bill from the server, refreshed whenever the cart, coupon, tip or area changes.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { cartShop, useCart, useCartLines } from "./cart";
import type { Quote } from "./types";

export function useQuote(areaId: string | undefined) {
  const { lines } = useCartLines();
  const tip = useCart((s) => s.tip);
  const coupon = useCart((s) => (cartShop(s.items) ? null : s.coupon)); // coupons are for Pakkinti Basket's own items
  const [state, setState] = useState<{ quote: Quote | null; error: string | null; couponError: string | null; loading: boolean }>({ quote: null, error: null, couponError: null, loading: true });
  const [tries, setTries] = useState(0);
  const run = useRef(0);
  const items = useMemo(() => JSON.stringify(Object.fromEntries(lines.map((l) => [l.product.id, l.qty]))), [lines]);

  useEffect(() => {
    const me = ++run.current;
    if (items === "{}") return;
    // The old bill goes at once, so nobody can continue with a total that is out of date.
    setState({ quote: null, error: null, couponError: null, loading: true });
    const timer = setTimeout(async () => {
      const body = { items: JSON.parse(items), tip, areaId };
      let r = await api<Quote>("/api/cart/quote", { body: coupon ? { ...body, coupon } : body });
      let couponError: string | null = null;
      if (!r.ok && r.code.includes("coupon")) {
        couponError = r.error; // bill without it, and say why
        r = await api<Quote>("/api/cart/quote", { body });
      }
      if (me !== run.current) return;
      setState(r.ok ? { quote: r.data, error: null, couponError, loading: false } : { quote: null, error: r.error, couponError, loading: false });
    }, 250);
    return () => clearTimeout(timer);
  }, [items, coupon, tip, areaId, tries]);

  const retry = useCallback(() => setTries((n) => n + 1), []);
  return { ...state, items, retry };
}
