"use client";

// Keeps the web admin panel, the packer screen and the shop in step with the server:
// store-team logins, order statuses, catalogue changes and store settings.
import { useEffect } from "react";
import { apiFetch } from "@/lib/backend";
import type { AddedArea } from "@/lib/data/serviceability";
import type { Fulfilment, Order } from "@/lib/orders";
import { SAMPLE_DATA } from "@/lib/sample-data";

type ServerOrder = Order & { storeStatus?: string; statusHistory?: { status: string; at: number; by?: string }[] };

/** True when an admin or packer is signed in on this device (their pushes are allowed). */
export function storeTeamSignedIn() {
  try {
    return !!JSON.parse(localStorage.getItem("kart-admin-session") ?? "null")?.state?.name || !!JSON.parse(localStorage.getItem("kart-staff") ?? "null")?.state?.staff;
  } catch {
    return false;
  }
}

function storeAdminSignedIn() {
  try {
    return !!JSON.parse(localStorage.getItem("kart-admin-session") ?? "null")?.state?.name;
  } catch {
    return false;
  }
}

// ---------- Order statuses ----------

// Calls about one order go out one after another, so "packed" never overtakes the picking details.
const queues = new Map<string, Promise<unknown>>();
function inOrder(orderId: string, call: () => Promise<unknown>) {
  const next = (queues.get(orderId) ?? Promise.resolve()).then(call, call);
  queues.set(orderId, next);
  void next.finally(() => queues.get(orderId) === next && queues.delete(orderId));
}

/** Tell the server an order moved on. A 409 (already further along) is fine. */
export function pushStatus(orderId: string, status: "accepted" | "picking" | "packed" | "out" | "delivered") {
  if (!storeTeamSignedIn()) return;
  inOrder(orderId, () => apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, { body: { status } }));
}

/** Packer's picking details (picked, missing, replacements offered) for the customer's phone. */
export function pushPacking(orderId: string, f: Fulfilment) {
  if (!storeTeamSignedIn()) return;
  const lines = Object.fromEntries(
    Object.entries(f.lines).map(([id, pl]) => [
      id,
      { picked: pl.picked, missing: pl.missing ?? 0, ...(pl.sub ? { sub: { productId: pl.sub.productId, qty: pl.sub.qty, status: pl.sub.status } } : {}) },
    ]),
  );
  inOrder(orderId, () => apiFetch(`/api/staff/orders/${encodeURIComponent(orderId)}/packing`, { method: "PUT", body: { lines, bags: f.bags } }));
}

/** Customer's answer to a replacement. */
export function pushReplacementAnswer(orderId: string, productId: number, approve: boolean) {
  void apiFetch(`/api/orders/${encodeURIComponent(orderId)}/replacements/${productId}`, { body: { approve } });
}

export function pushStoreCancel(orderId: string, reason: string) {
  if (!storeTeamSignedIn()) return;
  void apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/cancel`, { body: { reason } });
}

/** Statuses newly stamped between two fulfilments, in order. */
export function stampedStatuses(before: Fulfilment | undefined, after: Fulfilment) {
  const out: ("picking" | "packed" | "out" | "delivered")[] = [];
  if (after.startedAt && !before?.startedAt) out.push("picking");
  if (after.packedAt && !before?.packedAt) out.push("packed");
  if (after.handedAt && !before?.handedAt) out.push("out");
  if (after.deliveredAt && !before?.deliveredAt) out.push("delivered");
  return out;
}

/**
 * Admin panel and packer screen: pull every customer's recent orders from the server
 * every 15 s, so orders placed on other phones show up and statuses stay current.
 */
export function useStoreOrdersSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let stop = false;
    const pull = async () => {
      const r = await apiFetch<{ orders: ServerOrder[] }>("/api/admin/orders?limit=100");
      if (stop) return;
      if (!r.ok && r.status === 401) return signOutStoreTeam(); // signed in before the server login existed, or expired
      if (!r.ok) return;
      const [{ useOrders }, { useOrderStatus }] = await Promise.all([import("@/lib/store/orders"), import("@/lib/store/order-status")]);
      useOrders.getState().mergeServerOrders(r.data.orders);
      // The server's status history is the truth for orders it knows.
      const entries = { ...useOrderStatus.getState().entries };
      for (const o of r.data.orders) {
        if (o.statusHistory?.length) entries[o.id] = o.statusHistory.filter((e) => e.status !== "new") as never;
      }
      useOrderStatus.setState({ entries });
      if (storeAdminSignedIn()) void (await import("@/lib/store/counter-bills")).pullCounterBills();
    };
    void pull();
    const timer = setInterval(pull, 15_000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [enabled]);
}

/** Customer tracking: refresh one order from the server every 10 s until it's finished. */
export function useServerOrder(id: string, active: boolean) {
  useEffect(() => {
    if (!active) return;
    let stop = false;
    const pull = async () => {
      const r = await apiFetch<{ order: ServerOrder }>(`/api/orders/${encodeURIComponent(id)}`);
      if (stop || !r.ok) return;
      const { useOrders } = await import("@/lib/store/orders");
      useOrders.getState().mergeServerOrders([r.data.order]);
    };
    void pull();
    const timer = setInterval(pull, 10_000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [id, active]);
}

async function signOutStoreTeam() {
  const [{ useAdminAuth }, { useStaff }] = await Promise.all([import("@/lib/store/admin-auth"), import("@/lib/store/staff")]);
  useAdminAuth.setState({ name: null });
  useStaff.setState({ staff: null });
}

// ---------- Catalogue (admin's product changes and stock) ----------

type CatalogDoc = { edits: object; added: object[]; deleted: number[]; extraCategories: object[]; extraSubcategories: object };

/** The shop and the admin panel load the store's catalogue changes and stock from the server. */
export async function pullCatalog() {
  // Shoppers see the stock of the shop serving their area; the store team sees the main shop's.
  const { useLocation } = await import("@/lib/store/location");
  const area = storeTeamSignedIn() ? null : useLocation.getState().area?.id;
  const r = await apiFetch<{ catalog: CatalogDoc; stock: Record<string, number>; ratings?: Record<string, [number, number]>; at: number }>(area ? `/api/catalog?areaId=${encodeURIComponent(area)}` : "/api/catalog");
  if (!r.ok) return false;
  const { useCatalogAdmin } = await import("@/lib/store/catalog-admin");
  const { catalog: c, stock, ratings, at } = r.data;
  (await import("@/lib/store/ratings")).useRatings.setState({ products: ratings ?? {} });
  if (!SAMPLE_DATA) await forgetSamples();
  useCatalogAdmin.setState({
    edits: c.edits as never,
    added: c.added as never,
    deleted: c.deleted,
    extraCategories: c.extraCategories as never,
    extraSubcategories: c.extraSubcategories as never,
    // Server stock is what's on the shelf right now; orders after this moment count against it.
    stock: Object.fromEntries(Object.entries(stock).map(([id, qty]) => [id, { qty, setAt: at }])),
  });
  return true;
}

/** This browser may still hold sample products from before the live site got its real list. */
async function forgetSamples() {
  const [{ readyList }, { useCart }, { useWishlist }] = await Promise.all([
    import("@/lib/api"),
    import("@/lib/store/cart"),
    import("@/lib/store/wishlist"),
  ]);
  const sample = new Set(readyList().map((p) => p.id));
  const { items } = useCart.getState();
  if (Object.keys(items).some((id) => sample.has(Number(id)))) {
    useCart.setState({ items: Object.fromEntries(Object.entries(items).filter(([id]) => !sample.has(Number(id)))) });
  }
  const { ids } = useWishlist.getState();
  if (ids.some((id) => sample.has(id))) useWishlist.setState({ ids: ids.filter((id) => !sample.has(id)) });
}

// Each admin change is sent on its own (not the whole catalogue), so a page with old data
// can't undo a change the store owner made from the app in the meantime.
function adminCall(method: string, path: string, body?: unknown) {
  if (!storeTeamSignedIn()) return;
  void apiFetch(path, { method, body: body ?? {} });
}

export const pushProduct = {
  add: (p: object & { id: number }, stock: number) => adminCall("POST", "/api/admin/products", { ...p, stock }),
  edit: (id: number, fields: object) => adminCall("PATCH", `/api/admin/products/${id}`, fields),
  remove: (id: number) => adminCall("DELETE", `/api/admin/products/${id}`),
  stock: (id: number, qty: number) => adminCall("PUT", `/api/admin/products/${id}/stock`, { qty }),
  category: (name: string, icon: string) => adminCall("POST", "/api/admin/categories", { name, icon }),
  subcategory: (slug: string, name: string) => adminCall("POST", `/api/admin/categories/${encodeURIComponent(slug)}/subcategories`, { name }),
  /** "Reset" in the admin panel: clears every catalogue change on the server. */
  resetAll: () =>
    adminCall("PUT", "/api/admin/catalog", { edits: {}, added: [], deleted: [], extraCategories: [], extraSubcategories: {} }),
};

// ---------- Store settings ----------

/** Everyone loads the store's hours, fees and zones from the server. */
export async function pullSettings() {
  const r = await apiFetch<{ settings: Record<string, unknown>; storePhone: string; whatsapp: string; busy: boolean; addedAreas: AddedArea[] }>("/api/store");
  if (!r.ok) return;
  const { useAreas } = await import("@/lib/store/areas");
  useAreas.getState().setAdded(r.data.addedAreas);
  const { useStoreSettings } = await import("@/lib/store/store-settings");
  useStoreSettings.setState({ ...r.data.settings, storePhone: r.data.storePhone, whatsapp: r.data.whatsapp, busyNow: r.data.busy } as never);
}

/** The board shows the rates the store typed, on every phone. */
export async function pullMandi() {
  const r = await apiFetch<{ days: Record<string, Record<string, number>> }>("/api/mandi");
  if (!r.ok || mandiTimer) return; // the admin is still typing; their own numbers win
  const { useMandi } = await import("@/lib/store/mandi");
  useMandi.setState({ days: r.data.days });
}

let mandiTimer: ReturnType<typeof setTimeout> | null = null;
let mandiChanged: Record<string, number | null> = {};

/** Admin typed a rate: send it (batched) to the server. */
export function pushMandi(group: string, rate: number | null) {
  mandiChanged[group] = rate;
  if (mandiTimer) clearTimeout(mandiTimer);
  mandiTimer = setTimeout(() => {
    mandiTimer = null;
    const rates = mandiChanged;
    mandiChanged = {};
    void apiFetch("/api/admin/mandi", { method: "PATCH", body: { rates } });
  }, 600);
}

let settingsTimer: ReturnType<typeof setTimeout> | null = null;
let changed: Record<string, unknown> = {};

/** Admin changed some settings: send just those fields (batched) to the server. */
export function pushSettings(fields: Record<string, unknown>) {
  if (!storeTeamSignedIn()) return;
  changed = { ...changed, ...fields, ...(fields.zones && changed.zones ? { zones: { ...(changed.zones as object), ...(fields.zones as object) } } : {}) };
  if (settingsTimer) clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => {
    settingsTimer = null;
    const body = changed;
    changed = {};
    void apiFetch("/api/admin/settings", { method: "PATCH", body });
  }, 400);
}
