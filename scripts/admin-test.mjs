// End-to-end check of the store-side API (admin and packers). Start the app first, then:
//   node scripts/admin-test.mjs [http://localhost:3000]
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;

function session() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie?.() ?? []) cookie = [cookie, c.split(";")[0]].filter(Boolean).join("; ");
    return { status: res.status, data: await res.json().catch(() => null) };
  };
}
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

const admin = session();
const packer = session();
const shopper = session();
const anon = session();

let r = await anon("GET", "/api/admin/orders");
check("store API needs a store login (401)", r.status === 401);
r = await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "wrong" });
check("wrong admin password refused", r.status === 401);
r = await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
check("admin logs in", r.status === 200 && r.data.staff.role === "admin", r.data);
r = await packer("POST", "/api/staff/login", { staffId: "pk01", pin: "1234" });
check("packer logs in", r.status === 200 && r.data.staff.role === "packer", r.data);

// Make sure the store is open for the test, then a customer orders.
r = await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
check("admin opens the store all day", r.status === 200 && r.data.settings.openHour === 0, r.data);
r = await packer("PATCH", "/api/admin/settings", { forceClosed: true });
check("packer can't change settings (403)", r.status === 403);

// Wholesale vegetable rates: typed by the admin, seen by everyone.
r = await admin("PATCH", "/api/admin/mandi", { rates: { onion: 24, potato: 18 } });
check("admin types mandi rates", r.status === 200 && r.data.days[r.data.day].onion === 24, r.data);
r = await admin("PATCH", "/api/admin/mandi", { rates: { potato: null } });
r = await anon("GET", "/api/mandi");
check("everyone sees them, and a cleared one is gone", r.data.days[r.data.day].onion === 24 && !("potato" in r.data.days[r.data.day]), r.data);
r = await packer("PATCH", "/api/admin/mandi", { rates: { onion: 1 } });
check("packer can't change mandi rates (403)", r.status === 403);
r = await admin("PATCH", "/api/admin/mandi", { rates: { onion: -5 } });
check("a bad mandi rate is refused", r.status === 400);
await admin("PATCH", "/api/admin/mandi", { rates: { onion: null } });

const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken });

// Admin adds a product and a price edit; the customer is billed the new prices.
r = await admin("POST", "/api/admin/products", { name: "Test Mangoes", brand: "Pakkinti Fresh", category: "fruits-vegetables", subcategory: "Fresh Fruits", unit: "1 kg", price: 120, mrp: 150, stock: 3 });
check("admin adds a product", r.status === 201 && r.data.product.id > 1000 && r.data.product.stock === 3, r.data);
const mango = r.data.product;
r = await admin("PATCH", `/api/admin/products/${mango.id}`, { price: 160 });
check("price over MRP refused", r.status === 400 && r.data.error.code === "price_over_mrp", r.data);
r = await admin("PATCH", `/api/admin/products/${mango.id}`, { price: 99 });
check("admin edits the price", r.data.product?.price === 99, r.data);
r = await anon("GET", `/api/products/${mango.id}`);
check("shop sees the new product and price", r.data.product?.price === 99 && r.data.product.stock === 3, r.data);
r = await anon("GET", "/api/catalog");
check("catalogue changes are public for the shop", r.data.catalog.added.some((p) => p.id === mango.id));

r = await shopper("POST", "/api/orders", { items: { [mango.id]: 2 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "upi", label: "UPI" } });
check("customer orders the new product", r.status === 201 && r.data.order.subtotal === 198 && r.data.order.storeStatus === "new", r.data);
const id = r.data.order.id;
const total = r.data.order.total;

r = await admin("GET", "/api/admin/orders?status=open");
check("order shows in the store's open orders", r.data.orders.some((o) => o.id === id && o.userId), r.data);
r = await admin("GET", "/api/admin/dashboard");
check("dashboard", r.status === 200 && r.data.today.orders >= 1 && Array.isArray(r.data.lowStock.items), r.data);

r = await packer("POST", `/api/staff/orders/${id}/status`, { status: "accepted" });
check("packer accepts", r.data.order?.storeStatus === "accepted", r.data);
r = await shopper("GET", `/api/orders/${id}`);
check("customer still sees 'placed' and can cancel", r.data.order.status === "placed" && r.data.order.canCancel, r.data);
r = await packer("POST", `/api/staff/orders/${id}/status`, { status: "picking" });
check("packer starts picking", r.data.order?.storeStatus === "picking");
r = await shopper("POST", `/api/orders/${id}/cancel`, {});
check("customer can't cancel once picking (409)", r.status === 409, r.data);
r = await packer("POST", `/api/staff/orders/${id}/status`, { status: "accepted" });
check("status can't go backwards (409)", r.status === 409, r.data);
r = await packer("POST", `/api/staff/orders/${id}/status`, { status: "out" });
check("packer hands to rider", r.data.order?.storeStatus === "out" && r.data.order.fulfilment.handedAt);
r = await shopper("GET", `/api/orders/${id}`);
check("customer tracking follows: out for delivery", r.data.order.status === "out" && !r.data.order.progress.delivered, r.data.order);
r = await packer("POST", `/api/staff/orders/${id}/status`, { status: "delivered" });
check("packer can't mark delivered (403)", r.status === 403);
r = await admin("POST", `/api/admin/orders/${id}/status`, { status: "delivered" });
check("admin marks delivered", r.data.order?.storeStatus === "delivered");
r = await shopper("GET", `/api/orders/${id}`);
check("customer sees delivered", r.data.order.status === "delivered" && r.data.order.progress.delivered);

// Store cancel with refund, and stock coming back.
r = await shopper("POST", "/api/orders", { items: { [mango.id]: 1 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "card", label: "Card" } });
check("second order", r.status === 201, r.data);
const id2 = r.data.order.id;
r = await anon("GET", `/api/products/${mango.id}`);
check("stock down to 0", r.data.product.stock === 0, r.data.product);
r = await packer("POST", `/api/admin/orders/${id2}/cancel`, {});
check("packer can't cancel (403)", r.status === 403);
r = await admin("POST", `/api/admin/orders/${id2}/cancel`, { reason: "Out of mangoes" });
check("admin cancels, paid order refunded", r.data.order?.cancel?.by === "store" && r.data.order.cancel.refund === r.data.order.total, r.data);
r = await anon("GET", `/api/products/${mango.id}`);
check("stock back on the shelf", r.data.product.stock === 1, r.data.product);
r = await shopper("GET", "/api/me/wallet");
check("refund in the customer's wallet", r.data.balance > 0 && r.data.balance !== total, r.data);

r = await admin("PUT", `/api/admin/products/${mango.id}/stock`, { qty: 25 });
check("set stock after a count", r.data.stock === 25, r.data);
r = await admin("POST", "/api/admin/categories", { name: `Test Cat ${phone}`, icon: "🧪" });
check("add category", r.status === 201, r.data);
r = await admin("POST", `/api/admin/categories/${r.data.category.slug}/subcategories`, { name: "Things" });
check("add sub-category", r.status === 201 && r.data.category.subcategories.includes("Things"), r.data);
r = await admin("GET", `/api/admin/customers?q=${phone}`);
check("find the customer", r.data.customers?.length === 1, r.data);
r = await admin("GET", `/api/admin/customers/${r.data.customers[0].id}`);
check("customer details with orders", r.data.orders.length === 2, r.data);
r = await admin("DELETE", `/api/admin/products/${mango.id}`);
check("remove product", r.status === 200);
r = await anon("GET", `/api/products/${mango.id}`);
check("removed from the shop", r.status === 404);

// Replacements: packer offers one, customer declines, refund settles when packed.
r = await shopper("POST", "/api/orders", { items: { 11: 2, 1: 1 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "upi", label: "UPI" } });
check("order for packing", r.status === 201, r.data);
const id3 = r.data.order.id;
const milk = r.data.order.lines.find((l) => l.productId === 11);
r = await packer("PUT", `/api/staff/orders/${id3}/packing`, { lines: { 11: { picked: 1, sub: { productId: 12, qty: 1 } }, 1: { picked: 0, missing: 1 } } });
check("packer offers a replacement and marks one missing", r.data.order?.fulfilment?.lines?.[11]?.sub?.status === "pending" && r.data.order.fulfilment.lines[11].sub.name, r.data);
r = await shopper("GET", `/api/orders/${id3}`);
check("customer sees the replacement waiting", r.data.order.fulfilment.lines[11].sub.status === "pending");
r = await packer("PUT", `/api/staff/orders/${id3}/packing`, { lines: { 11: { picked: 1, sub: { productId: 12, qty: 1, status: "rejected" } } } });
check("packer can't decline for the customer before the wait", r.data.order?.fulfilment.lines[11].sub.status === "pending", r.data);
r = await shopper("POST", `/api/orders/${id3}/replacements/11`, { approve: false });
check("customer declines", r.data.order?.fulfilment.lines[11].sub.status === "rejected", r.data);
r = await shopper("POST", `/api/orders/${id3}/replacements/11`, { approve: true });
check("can't answer twice (409)", r.status === 409);
const walletBefore = (await shopper("GET", "/api/me/wallet")).data.balance;
r = await packer("POST", `/api/staff/orders/${id3}/status`, { status: "packed" });
const expected = milk.price * 1 + r.data.order.lines.find((l) => l.productId === 1).price;
check("packed: missing and declined items refunded once", r.data.order?.packRefund === expected, { got: r.data.order?.packRefund, expected });
r = await shopper("GET", "/api/me/wallet");
check("refund in the wallet", r.data.balance === walletBefore + expected, { before: walletBefore, after: r.data.balance });
r = await packer("POST", `/api/staff/orders/${id3}/status`, { status: "out" });
check("not refunded again on the next step", (await shopper("GET", "/api/me/wallet")).data.balance === walletBefore + expected);

// Counter billing and the day's sales report.
const before = (await anon("GET", "/api/products/12")).data.product.stock;
r = await admin("POST", "/api/admin/counter-bills", { lines: [{ productId: 12, qty: 2 }], discount: 5, payment: "UPI", customer: "Walk-in" });
check("counter bill saved with catalogue prices", r.status === 201 && /^B-\d{4}$/.test(r.data.bill.id) && r.data.bill.total === r.data.bill.subtotal - 5, r.data);
const bill = r.data.bill;
r = await anon("GET", "/api/products/12");
check("counter sale takes stock off the shelf", r.data.product.stock === Math.max(0, before - 2), { before, after: r.data.product.stock });
r = await packer("POST", "/api/admin/counter-bills", { lines: [{ productId: 12, qty: 1 }], payment: "Cash" });
check("packers can't bill (403)", r.status === 403);
r = await admin("GET", "/api/admin/counter-bills?limit=5");
check("counter bills listed", r.data.bills.some((b) => b.id === bill.id));
r = await admin("GET", "/api/admin/reports/sales");
check("sales report has today's orders and the bill", r.status === 200 && r.data.counter.bills >= 1 && r.data.online.orders >= 3 && r.data.byPayment.UPI > 0 && r.data.items.length > 0, r.data && { ...r.data, orders: r.data.orders?.length, counterBills: r.data.counterBills?.length });

r = await admin("PATCH", "/api/admin/settings", { forceClosed: true });
r = await shopper("POST", "/api/orders", { items: { 1: 1 }, address: "Home · Vuyyuru", pincode: "521165", payment: { kind: "cod" } });
check("closed store refuses orders", r.status === 409 && r.data.error.code === "store_closed", r.data);
r = await admin("PATCH", "/api/admin/settings", { forceClosed: false, zones: { kankipadu: { paused: true } } });
r = await shopper("POST", "/api/orders", { items: { 1: 1 }, address: "Home · Kankipadu", pincode: "521151", payment: { kind: "cod" } });
check("paused zone refuses orders", r.status === 409 && r.data.error.code === "zone_paused", r.data);
await admin("PATCH", "/api/admin/settings", { openHour: 6, closeHour: 1, lateFee: 15, autoSurge: true, zones: { kankipadu: { paused: false } } });

r = await admin("POST", "/api/admin/logout", {});
r = await admin("GET", "/api/admin/me");
check("admin logged out", r.data.staff === null, r.data);

console.log(`\nAll ${passed} store-side checks passed against ${BASE}`);
