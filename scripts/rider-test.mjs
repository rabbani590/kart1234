// End-to-end check of the delivery rider API. Start the app first (demo admin login), then:
//   node scripts/rider-test.mjs [http://localhost:3000]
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
const err = (r, status, code) => r.status === status && r.data?.error?.code === code;

const admin = session();
const shopper = session();
const anon = session();
const a = session();
const b = session();

await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });

// Riders and login
let r = await anon("GET", "/api/rider/orders");
check("rider API needs a rider login", err(r, 401, "unauthorized"), r.data);
r = await admin("POST", "/api/admin/riders", { name: "Test Rider", phone: "9000011111", vehicle: "AP 16 ZZ 0001", pin: "4821" });
check("admin adds a rider", r.status === 201 && /^RD\d+$/.test(r.data.rider.id) && !JSON.stringify(r.data).includes("pinHash"), r.data);
const idA = r.data.rider.id;
const idB = (await admin("POST", "/api/admin/riders", { name: "Second Rider", phone: "9000022222", pin: "5555" })).data.rider.id;
r = await a("POST", "/api/rider/login", { riderId: idA, pin: "0000" });
check("wrong PIN refused", err(r, 401, "bad_login"), r.data);
r = await a("POST", "/api/rider/login", { riderId: idA.toLowerCase(), pin: "4821" });
check("rider logs in", r.status === 200 && r.data.token && r.data.rider.id === idA, r.data);
await b("POST", "/api/rider/login", { riderId: idB, pin: "5555" });
r = await anon("POST", "/api/rider/login", { riderId: "RD01", pin: "1234" });
check("demo rider logs in", r.status === 200, r.data);
const staffWithRider = await a("GET", "/api/admin/orders");
check("rider login opens no store pages", staffWithRider.status === 401);
r = await a("POST", "/api/rider/devices", { token: "rider-phone-" + idA, platform: "android", lang: "te" });
check("rider phone saved for messages", r.data.device?.lang === "te", r.data);

// Customer orders
const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken });
await admin("PUT", "/api/admin/products/1/stock", { qty: 100 });
const order = async (kind, place = { address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165" }) => {
  const o = await shopper("POST", "/api/orders", { items: { 1: 1 }, ...place, payment: { kind }, tip: 10 });
  check(`customer orders (${kind})`, o.status === 201 && /^\d{4}$/.test(o.data.order.deliveryCode) && !o.data.order.riderAssigned, o.data);
  return o.data.order;
};
const status = (id, s) => admin("POST", `/api/admin/orders/${id}/status`, { status: s });
const act = (who, id, what, body = {}) => who("POST", `/api/rider/orders/${id}/${what}`, body);
const offered = async (who, id) => (await who("GET", "/api/rider/orders")).data.available.find((o) => o.id === id);

const o1 = await order("cod");
await a("PATCH", "/api/rider/me", { online: true });
check("new order is not offered until the store accepts", !(await offered(a, o1.id)));
r = await status(o1.id, "accepted");
check("store doesn't see the delivery code", r.status === 200 && !("deliveryCode" in r.data.order), r.data);
const offer = await offered(a, o1.id);
check("rider sees the offer without the customer's details", offer?.km <= 5 && offer.payout === 25 && offer.collect === o1.total && !offer.customer && !offer.address, offer);
r = await act(b, o1.id, "accept");
check("offline rider can't accept", err(r, 409, "offline"), r.data);
await b("PATCH", "/api/rider/me", { online: true });
const both = await Promise.all([act(a, o1.id, "accept"), act(b, o1.id, "accept")]);
check("two riders at once: only one gets it", both.map((x) => x.status).sort().join() === "200,409", both.map((x) => x.data));
const [me, meId, other] = both[0].status === 200 ? [a, idA, b] : [b, idB, a];
r = await me("GET", `/api/rider/orders/${o1.id}`);
check("rider now sees customer, address, items", r.data.order.customer.phone === phone && r.data.order.address && r.data.order.items.length === 1, r.data);
r = await other("GET", `/api/rider/orders/${o1.id}`);
check("other rider can't open it", r.status === 404);
r = await act(me, o1.id, "pickup");
check("can't pick up before it is packed", err(r, 409, "not_packed"), r.data);
await status(o1.id, "packed");
await act(me, o1.id, "at-store");
r = await act(me, o1.id, "arrived");
check("can't arrive before pickup", err(r, 409, "not_picked"), r.data);
r = await act(me, o1.id, "pickup");
check("rider picks up", r.data.order?.stage === "picked" && r.data.order.storeStatus === "out", r.data);
await me("POST", "/api/rider/location", { lat: 16.366, lng: 80.843 });
r = await shopper("GET", `/api/orders/${o1.id}/rider`);
check("customer sees the real rider and location", r.data.assigned && r.data.location?.lat === 16.366 && r.data.rider.phone.startsWith("+91 90000"), r.data);
check("no marked house: the map gets the village and an estimate", r.data.drop?.exact === false && r.data.pickup?.name && r.data.etaMinutes >= 1, r.data);
check("another customer can't see the rider", (await anon("GET", `/api/orders/${o1.id}/rider`)).status === 401);
r = await admin("GET", "/api/admin/deliveries");
check("admin's map has the delivery", r.data.deliveries.some((d) => d.id === o1.id && d.stage === "picked" && d.location?.lat === 16.366 && d.rider.id === meId), r.data);
check("only the admin gets that map", (await me("GET", "/api/admin/deliveries")).status === 401);
r = await shopper("GET", `/api/orders/${o1.id}`);
check("customer sees out for delivery, not the rider's pay", r.data.order.status === "out" && r.data.order.riderAssigned && !r.data.order.dispatch, r.data);
r = await shopper("GET", "/api/me/notifications");
check("customer's message has the delivery code", r.data.notifications.some((n) => n.orderId === o1.id && n.body.includes(o1.deliveryCode)), r.data);
r = await admin("POST", `/api/admin/orders/${o1.id}/cancel`, {});
check("store can't cancel while the rider has it", err(r, 409, "cannot_cancel"), r.data);
await act(me, o1.id, "arrived");
r = await act(me, o1.id, "deliver", { code: o1.deliveryCode });
check("cash order needs the money first", err(r, 409, "collect_payment") && r.data.error.collect === o1.total, r.data);
const bad = o1.deliveryCode === "1111" ? "2222" : "1111";
r = await act(me, o1.id, "deliver", { code: bad, collected: "cash" });
check("wrong code refused", err(r, 400, "wrong_code") && r.data.error.triesLeft === 4, r.data);
for (let i = 0; i < 4; i++) await act(me, o1.id, "deliver", { code: bad, collected: "cash" });
r = await act(me, o1.id, "deliver", { code: o1.deliveryCode, collected: "cash" });
check("code locks after 5 wrong tries", err(r, 429, "code_locked"), r.data);
r = await act(me, o1.id, "deliver", { noCodeReason: "Customer's phone is off", collected: "cash" });
check("delivered with a reason instead", r.data.order?.stage === "delivered" && !r.data.order.customer, r.data);
r = await shopper("GET", `/api/orders/${o1.id}/rider`);
check("after delivery the customer no longer sees where the rider is", r.data.location === null && r.data.etaMinutes === null, r.data);
r = await admin("GET", "/api/admin/deliveries");
check("a finished delivery leaves the admin's map", !r.data.deliveries.some((d) => d.id === o1.id), r.data);
r = await act(me, o1.id, "deliver", { code: o1.deliveryCode, collected: "cash" });
check("can't deliver twice", err(r, 409, "order_closed"), r.data);
r = await shopper("GET", `/api/orders/${o1.id}`);
check("customer sees delivered and paid", r.data.order.status === "delivered" && r.data.order.paid, r.data);
r = await admin("GET", `/api/admin/orders/${o1.id}`);
check("admin sees why there was no code", r.data.order.dispatch.noCodeReason?.includes("phone is off"), r.data);

// Money
r = await me("GET", "/api/rider/earnings");
check("earnings: trip pay, tip and cash in hand", r.data.today.deliveries === 1 && r.data.today.tips === 10 && r.data.today.total === offer.payout + 10 && r.data.cashInHand === o1.total, r.data);
r = await admin("POST", `/api/admin/riders/${meId}/deposits`, { amount: o1.total + 1 });
check("can't deposit more than collected", err(r, 409, "too_much"), r.data);
r = await admin("POST", `/api/admin/riders/${meId}/deposits`, { amount: o1.total });
check("cash handed to the store", r.data.rider?.cashInHand === 0, r.data);
// Incentives, months and payments to the rider
const pay1 = offer.payout + 10;
const rules = "/api/admin/rider-incentives";
r = await admin("GET", rules);
check("no incentives until the admin adds one", r.status === 200 && r.data.incentives.length === 0, r.data);
r = await me("POST", rules, { per: "day", trips: 1, amount: 50 });
check("riders can't set incentives", r.status === 401, r.data);
r = await admin("POST", rules, { per: "year", trips: 1, amount: 50 });
check("incentive needs day, week or month", err(r, 400, "bad_field"), r.data);
const rule1 = (await admin("POST", rules, { per: "day", trips: 1, amount: 50 })).data.incentive;
await admin("POST", rules, { per: "month", trips: 2, amount: 200 });
r = await admin("POST", rules, { per: "day", trips: 1, amount: 60 });
check("same target can't be added twice", err(r, 409, "exists"), r.data);
r = await me("GET", "/api/rider/earnings");
check("target reached today adds the incentive", r.data.today.bonus === 50 && r.data.today.total === pay1 + 50 && r.data.month.total === pay1 + 50 && r.data.due === pay1 + 50, r.data);
check("rider sees how far the next target is", r.data.incentives.some((x) => x.per === "month" && x.trips === 2 && x.done === 1), r.data.incentives);
await admin("DELETE", `${rules}/${rule1.id}`);
r = await me("GET", "/api/rider/earnings");
check("incentive removed right after adding pays nobody", r.data.today.bonus === 0 && r.data.due === pay1, r.data);
const month = r.data.month.month;
r = await me("GET", `/api/rider/earnings/${month}`);
check("month day by day", r.data.deliveries === 1 && r.data.total === pay1 && r.data.days.length === 1 && r.data.days[0].total === pay1, r.data);
r = await me("GET", "/api/rider/earnings/2026-13");
check("bad month refused", err(r, 400, "bad_field"), r.data);
const pays = `/api/admin/riders/${meId}/payments`;
r = await admin("POST", pays, { amount: pay1 + 1, method: "cash" });
check("can't record more than is owed", err(r, 409, "too_much") && r.data.error.due === pay1, r.data);
r = await admin("POST", pays, { amount: 10, method: "gold" });
check("payment needs a known method", err(r, 400, "bad_field"), r.data);
r = await me("POST", pays, { amount: 1, method: "cash" });
check("riders can't record payments", r.status === 401, r.data);
const twice = await Promise.all([1, 2].map(() => admin("POST", pays, { amount: pay1, method: "upi", note: "Ref 42" })));
check("pressing twice records one payment", twice.map((x) => x.status).sort().join() === "201,409", twice.map((x) => x.data));
r = await me("GET", "/api/rider/payments");
check("rider sees the payment", r.data.payments.length === 1 && r.data.payments[0].amount === pay1 && r.data.payments[0].note === "Ref 42" && !("by" in r.data.payments[0]), r.data);
const paymentId = r.data.payments[0].id;
check("nothing owed after paying", (await me("GET", "/api/rider/earnings")).data.due === 0);
r = await admin("DELETE", `${pays}/${paymentId}`);
check("payment recorded by mistake is cancelled but kept", r.data.due === pay1 && r.data.payments[0].cancelled?.at > 0, r.data);
check("rider no longer sees it", (await me("GET", "/api/rider/payments")).data.payments.length === 0);
r = await admin("DELETE", `${pays}/${paymentId}`);
check("can't cancel it twice", err(r, 404, "not_found"), r.data);
r = await admin("GET", "/api/admin/riders");
check("riders list shows month and pay owed", r.data.riders.find((x) => x.id === meId)?.due === pay1, r.data);
r = await admin("GET", `/api/admin/riders/${meId}/pay`);
check("admin's pay page for the rider", r.data.month.month === month && r.data.earned === pay1 && r.data.rider.id === meId, r.data);

r = await me("GET", "/api/rider/history");
check("history lists the delivery", r.data.orders.some((o) => o.id === o1.id), r.data);

// Prepaid order: pass, admin assigns, right code
const o2 = await order("upi");
await status(o2.id, "accepted");
await act(a, o2.id, "accept");
r = await act(a, o2.id, "pass");
check("rider gives an order back and it isn't offered again", r.data.ok && !(await offered(a, o2.id)) && !!(await offered(b, o2.id)), r.data);
r = await admin("PUT", `/api/admin/orders/${o2.id}/rider`, { riderId: idA });
check("admin assigns a rider", r.data.order?.dispatch.riderId === idA && r.data.order.rider.name === "Test Rider", r.data);
await status(o2.id, "packed");
await status(o2.id, "out"); // the packer hands it over first
await act(a, o2.id, "pickup");
r = await admin("PUT", `/api/admin/orders/${o2.id}/rider`, { riderId: idB });
check("admin can't move an order the rider holds", err(r, 409, "already_picked"), r.data);
r = await act(a, o2.id, "deliver", { code: o2.deliveryCode });
check("prepaid order delivered with the right code", r.data.order?.stage === "delivered" && r.data.order.collected === null, r.data);

// Failed delivery: reassign, then cancel with refund
const o3 = await order("upi");
await status(o3.id, "packed");
await act(a, o3.id, "accept");
await act(a, o3.id, "pickup");
r = await act(a, o3.id, "fail", { reason: "Nobody home" });
check("delivery fails", r.data.order?.stage === "failed", r.data);
r = await act(a, o3.id, "deliver", { code: o3.deliveryCode });
check("failed order is closed for that rider", err(r, 409, "order_closed"), r.data);
r = await admin("PUT", `/api/admin/orders/${o3.id}/rider`, { riderId: idB });
check("failed order goes to another rider", r.data.order?.dispatch.riderId === idB, r.data);
await act(b, o3.id, "pickup");
await act(b, o3.id, "fail", { reason: "Wrong address" });
r = await admin("POST", `/api/admin/orders/${o3.id}/cancel`, { reason: "Could not deliver" });
check("store cancels it with a refund", r.data.order?.cancel.refund === o3.total, r.data);

// A house marked on the map
const spot = { lat: 16.3701, lng: 80.8466 };
const marked = await order("upi", { address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", spot });
await status(marked.id, "accepted");
r = await admin("PUT", `/api/admin/orders/${marked.id}/rider`, { riderId: idA });
r = await a("GET", `/api/rider/orders/${marked.id}`);
check("rider gets the marked house and directions to it", r.data.order.drop.exact && r.data.order.drop.lat === spot.lat && r.data.order.mapsUrl.includes("16.3701"), r.data);
r = await shopper("GET", `/api/orders/${marked.id}/rider`);
check("no rider position before the bag is picked up", r.data.assigned && r.data.location === null && r.data.drop.exact, r.data);
await act(a, marked.id, "pass");
const wrongSpot = await order("upi", { address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", spot: { lat: 17.385, lng: 78.4867 } });
check("a mark far from the address is left out", !wrongSpot.spot, wrongSpot);
r = await shopper("POST", "/api/orders", { items: { 1: 1 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", spot: { lat: "x" }, payment: { kind: "upi" } });
check("a broken mark is refused", err(r, 400, "bad_field"), r.data);
const addr = { label: "Home", name: "Test", phone: "9876543210", line1: "1-2", area: "Main Road", city: "Vuyyuru", pincode: "521165", spot };
r = await shopper("POST", "/api/me/addresses", addr);
check("address keeps the mark", r.data.address?.spot?.lat === spot.lat, r.data);
const addrId = r.data.address.id;
r = await shopper("PATCH", `/api/me/addresses/${addrId}`, { landmark: "Temple" });
check("a small change keeps it", r.data.address?.spot?.lat === spot.lat, r.data);
r = await shopper("PATCH", `/api/me/addresses/${addrId}`, { line1: "9-9" });
check("a new house number drops it", r.data.address && !r.data.address.spot, r.data);

// Pay beyond 5 km
const far = await order("upi", { address: "Home · 3-4, Bandar Road, Kankipadu", pincode: "521151" });
await status(far.id, "accepted");
const farOffer = await offered(a, far.id);
check("trip over 5 km pays ₹6 more for each extra km", farOffer?.km > 5 && farOffer.payout === Math.round(25 + 6 * (farOffer.km - 5)), farOffer);

// Limits and blocking
const many = [];
for (let i = 0; i < 4; i++) {
  const o = await order("upi");
  await status(o.id, "accepted");
  many.push((await act(a, o.id, "accept")).status);
}
check("a rider carries 3 orders at most", many.join() === "200,200,200,409", many);
await admin("PATCH", `/api/admin/riders/${idA}`, { active: false });
r = await a("GET", "/api/rider/me");
check("blocked rider is logged out at once", r.status === 401, r.data);
r = await admin("PATCH", `/api/admin/riders/${idB}`, { pin: "7777" });
check("new PIN ends the old login", r.status === 200 && (await b("GET", "/api/rider/me")).status === 401);
for (let i = 0; i < 5; i++) await b("POST", "/api/rider/login", { riderId: idB, pin: "0000" });
r = await b("POST", "/api/rider/login", { riderId: idB, pin: "7777" });
check("login locks after 5 wrong PINs", err(r, 429, "login_locked"), r.data);

console.log(`\nAll ${passed} checks passed.`);
