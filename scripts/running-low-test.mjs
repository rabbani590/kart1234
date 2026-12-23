// "Running low?" reminders. They need orders from past weeks, which the API can't make, so this script
// writes its own data file and starts its own copy of the site on port 4020. Build first, then:
//   npm run build && npm run test:running-low
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = 4020;
const BASE = `http://localhost:${PORT}`;
const DAY = 86_400_000;
const KEY = "running-low-test";
const now = Date.now();
let failed = 0;
function check(name, cond, extra) {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`, cond || extra === undefined ? "" : JSON.stringify(extra).slice(0, 1500));
}

// ---------- Customers with a past ----------
const P = { rice: [76, "Sona Masoori Rice", "5 kg"], basmati: [31, "Basmati Rice", "1 kg"], dal: [33, "Toor Dal", "1 kg"], sugar: [72, "Sugar", "1 kg"], milk: [11, "Toned Fresh Milk", "500 ml"], soldout: [68, "Mustard Seeds", "100 g"] };
let n = 100000;
const order = (userId, daysAgo, items, more = {}) => ({
  id: `PB${++n}`, userId, placedAt: now - daysAgo * DAY, subtotal: 100, saved: 0, delivery: 0, handling: 0, total: 100, address: "Home", payment: "Cash on delivery", areaId: "vuyyuru",
  rider: { name: "", phone: "", rating: 0, vehicle: "" }, storeStatus: "delivered",
  lines: items.map(([p, qty]) => ({ productId: P[p][0], slug: p, name: P[p][1], icon: "🛒", unit: P[p][2], price: 100, mrp: 100, qty })),
  ...more,
});
const users = ["9000011101", "9000011102", "9000011103", "9000011104", "9000011105"].map((phone, i) => ({ id: `u${i + 1}`, phone, name: `Test ${i + 1}`, createdAt: now - 200 * DAY, addresses: [], wallet: 0 }));
const orders = [
  // u1: rice every 25 days (last 24 days ago), dal every 30 (last 5 ago), sugar twice only, milk every 2 days
  ...[74, 49, 24].map((d) => order("u1", d, [["rice", 2]])),
  ...[65, 35, 5].map((d) => order("u1", d, [["dal", 1]])),
  ...[60, 30].map((d) => order("u1", d, [["sugar", 1]])),
  ...[6, 4, 2].map((d) => order("u1", d, [["milk", 1]])),
  // u2: rice too, but the newest one was cancelled, and one was for the parents: only two real ones
  ...[74, 49].map((d) => order("u2", d, [["rice", 2]])),
  order("u2", 24, [["rice", 2]], { cancelledAt: now - 24 * DAY, storeStatus: "cancelled" }),
  order("u2", 24, [["rice", 2]], { forOther: { name: "Amma", phone: "9000011199", hidePrices: false } }),
  // u3: bought regularly until long ago, and mustard that is sold out now
  ...[250, 225, 200].map((d) => order("u3", d, [["rice", 2]])),
  ...[90, 60, 30].map((d) => order("u3", d, [["soldout", 1]])),
  // u5: like u1, with a daily delivery that has rice in it, which doesn't count as a purchase
  ...[74, 49, 24].map((d) => order("u5", d, [["rice", 2]])),
  ...[3, 2, 1].map((d) => order("u5", d, [["rice", 1]], { repeat: { id: "r1", date: "2026-01-01" } })),
].sort((a, b) => b.placedAt - a.placedAt);
const file = join(mkdtempSync(join(tmpdir(), "low-")), "db.json");
writeFileSync(file, JSON.stringify({ version: 2, users, orders, txns: [], stock: { 76: 50, 33: 50, 72: 50, 11: 50, 31: 50, 68: 0 }, devices: [], notifications: [] }));

const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env: { ...process.env, KART_DATA_FILE: file, DATABASE_URL: "", POSTGRES_URL: "", SAMPLE_DATA: "on", KART_RESET_KEY: KEY }, stdio: "ignore" });
const call = async (token, method, path, body) => {
  const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => null) };
};
async function login(phone) {
  const { data: s } = await call("", "POST", "/api/auth/send-otp", { phone });
  const { data: v } = await call("", "POST", "/api/auth/verify-otp", { phone, otp: s.demoOtp, otpToken: s.otpToken });
  return (method, body, path = "/api/me/running-low") => call(v.token, method, path, body);
}

try {
  for (let i = 0; i < 60 && !(await fetch(`${BASE}/api/store`).catch(() => null))?.ok; i++) await new Promise((r) => setTimeout(r, 500));
  check("needs a login", (await call("", "GET", "/api/me/running-low")).status === 401);
  const [u1, u2, u3, u4, u5] = await Promise.all(users.map((u) => login(u.phone)));

  let { data } = await u1("GET");
  const [rice] = data.items;
  check("rice bought every 25 days is running low after 24", data.items.length === 1 && rice.key === "s:rice" && rice.everyDays === 25 && rice.product.id === 76 && rice.qty === 2 && rice.product.inStock, data);
  check("dal bought 5 days ago is known, but not due", data.next.length === 1 && data.next[0].key === "s:toor-dal" && data.next[0].everyDays === 30, data.next);
  check("nothing about things bought twice, or every other day", ![...data.items, ...data.next].some((i) => /Sugar|Milk/.test(i.name)), data);
  check("messages are off until asked for, reminders on", data.alerts === false && data.on === true);

  ({ data } = await u2("GET"));
  check("cancelled orders and orders for parents don't count", !data.items.length && !data.next.length && data.learning && data.started, data);
  ({ data } = await u3("GET"));
  check("something not bought for months is left alone", !JSON.stringify(data).includes("Rice"), data);
  check("a sold-out item shows without a product to add", data.items.length === 1 && data.items[0].product === null, data);
  ({ data } = await u4("GET"));
  check("a new customer sees nothing", !data.items.length && data.learning && !data.started, data);

  ({ data } = await u1("PATCH", { later: "s:rice" }));
  check("I still have some: quiet for now", !data.items.length && data.next.some((i) => i.key === "s:rice"), data);
  ({ data } = await u1("PATCH", { never: "s:toor-dal" }));
  check("don't ask about dal", data.never[0]?.name === "Toor Dal" && !data.next.some((i) => i.key === "s:toor-dal"), data);
  ({ data } = await u1("PATCH", { again: "s:toor-dal" }));
  check("ask about dal again", !data.never.length && data.next.some((i) => i.key === "s:toor-dal"), data);
  check("someone else's item is refused", (await u4("PATCH", { later: "s:rice" })).status === 404);
  check("a wrong switch is refused", (await u1("PATCH", { on: "yes" })).status === 400);
  ({ data } = await u1("PATCH", { alerts: true }));
  check("messages switched on", data.alerts === true);

  // The daily job, told that it is noon or 5 in the morning in India today.
  const istMidnight = Math.floor((now + 5.5 * 3_600_000) / DAY) * DAY - 5.5 * 3_600_000;
  const job = async (hour) => (await fetch(`${BASE}/api/cron/repeats?now=${istMidnight + hour * 3_600_000}`, { headers: { "x-reset-key": KEY } }).then((r) => r.json())).runningLow;
  const inbox = async (who, lang = "en") => (await who("GET", undefined, `/api/me/notifications?lang=${lang}`)).data.notifications;
  await u3("PATCH", { alerts: true });
  check("no message while they said they still have some, or when it is sold out", (await job(12)) === 0);
  await u5("PATCH", { alerts: true });
  check("nothing is sent at 5 in the morning", (await job(5)) === 0);
  check("at noon one message goes out", (await job(12)) === 1);
  const [msg] = await inbox(u5);
  check("it names the item", msg?.kind === "reminder" && msg.body.startsWith("Sona Masoori Rice may finish soon"), msg);
  check("and is in Telugu for Telugu readers", (await inbox(u5, "te"))[0].body.includes("సోనా మసూరి బియ్యం"));
  check("the same purchase is not mentioned twice", (await job(13)) === 0 && (await inbox(u5)).length === 1);
  check("no one else got a message", !(await inbox(u1)).length && !(await inbox(u2)).length && !(await inbox(u3)).length);

  ({ data } = await u1("PATCH", { on: false }));
  check("switched off: nothing is shown", !data.on && !data.items.length && !data.next.length, data);
} catch (e) {
  failed++;
  console.error(e);
} finally {
  site.kill();
}
console.log(failed ? `\n${failed} failed.` : "\nAll good.");
process.exit(failed ? 1 : 0);
