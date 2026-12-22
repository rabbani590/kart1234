"use client";

// Keeps the web admin panel, the packer screen and the shop in step with the server:
// store-team logins, order statuses, catalogue changes and store settings.
import { useEffect } from "react";
import { apiFetch } from "@/lib/backend";
import type { Fulfilment, Order } from "@/lib/orders";

type ServerOrder = Order & { storeStatus?: string; statusHistory?: { status: string; at: number; by?: string }[] };

/** True when an admin or packer is signed in on this device (their pushes are allowed). */
export function storeTeamSignedIn() {
  try {
    return !!JSON.parse(localStorage.getItem("kart-admin-session") ?? "null")?.state?.name || !!JSON.parse(localStorage.getItem("kart-staff") ?? "null")?.state?.staff;
  } catch {
    return false;
  }
}

// ---------- Order statuses ----------

/** Tell the server an order moved on. A 409 (already further along) is fine. */
export function pushStatus(orderId: string, status: "accepted" | "picking" | "packed" | "out" | "delivered") {
  if (!storeTeamSignedIn()) return;
  void apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, { body: { status } });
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
  const r = await apiFetch<{ catalog: CatalogDoc; stock: Record<string, number>; at: number }>("/api/catalog");
  if (!r.ok) return false;
  const { useCatalogAdmin } = await import("@/lib/store/catalog-admin");
  const { catalog: c, stock, at } = r.data;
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

let catalogTimer: ReturnType<typeof setTimeout> | null = null;
const stockChanged = new Set<number>();

/** Admin changed the catalogue: send it (batched) to the server. */
export function pushCatalog(stockIds: number[] = []) {
  if (!storeTeamSignedIn()) return;
  stockIds.forEach((id) => stockChanged.add(id));
  if (catalogTimer) clearTimeout(catalogTimer);
  catalogTimer = setTimeout(async () => {
    catalogTimer = null;
    const { useCatalogAdmin, availableStock } = await import("@/lib/store/catalog-admin");
    const { useOrders } = await import("@/lib/store/orders");
    const s = useCatalogAdmin.getState();
    const ids = [...stockChanged];
    stockChanged.clear();
    const orders = useOrders.getState().orders;
    const stock = Object.fromEntries(ids.map((id) => [id, availableStock(id, s.stock, orders)]));
    await apiFetch("/api/admin/catalog", {
      method: "PUT",
      body: { edits: s.edits, added: s.added, deleted: s.deleted, extraCategories: s.extraCategories, extraSubcategories: s.extraSubcategories, stock },
    });
  }, 400);
}

// ---------- Store settings ----------

/** Everyone loads the store's hours, fees and zones from the server. */
export async function pullSettings() {
  const r = await apiFetch<{ settings: Record<string, unknown>; storePhone: string; whatsapp: string }>("/api/store");
  if (!r.ok) return;
  const { useStoreSettings } = await import("@/lib/store/store-settings");
  useStoreSettings.setState({ ...r.data.settings, storePhone: r.data.storePhone, whatsapp: r.data.whatsapp } as never);
}

let settingsTimer: ReturnType<typeof setTimeout> | null = null;

/** Admin changed the settings: send them (batched) to the server. */
export function pushSettings() {
  if (!storeTeamSignedIn()) return;
  if (settingsTimer) clearTimeout(settingsTimer);
  settingsTimer = setTimeout(async () => {
    settingsTimer = null;
    const { useStoreSettings } = await import("@/lib/store/store-settings");
    const s = useStoreSettings.getState();
    await apiFetch("/api/admin/settings", {
      method: "PATCH",
      body: {
        openHour: s.openHour,
        closeHour: s.closeHour,
        forceClosed: s.forceClosed,
        surgeOn: s.surgeOn,
        surgeFee: s.surgeFee,
        surgeReason: s.surgeReason,
        autoSurge: s.autoSurge,
        lateFrom: s.lateFrom,
        lateFee: s.lateFee,
        zones: s.zones,
        storePhone: s.storePhone,
        whatsapp: s.whatsapp,
      },
    });
  }, 400);
}
