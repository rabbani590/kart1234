// Do the limits on wrong passwords and PINs hold when Vercel runs several copies of the server?
// Start two copies with the same DATABASE_URL (a test database), then:
//   node scripts/limits-test.mjs http://localhost:3101 http://localhost:3102
const [A, B] = process.argv.slice(2);
if (!A || !B) {
  console.error("Give the addresses of two server copies with the same database.");
  process.exit(1);
}
let passed = 0;
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}
const run = Math.floor(Math.random() * 250);
let turn = 0;
/** One try, on the two copies in turn. */
async function tryPin(pin, ip, rider = "RD01") {
  const res = await fetch(`${turn++ % 2 ? A : B}/api/rider/login`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ riderId: rider, id: rider, pin }) });
  return { status: res.status, code: (await res.json()).error?.code };
}
const count = (list, code) => list.filter((r) => r.code === code).length;

let r = await tryPin("1234", `10.1.${run}.1`);
check("the right PIN works", r.status === 200, r);
let all = [];
for (let i = 0; i < 7; i++) all.push(await tryPin("0000", `10.2.${run}.1`));
check("5 wrong tries over both copies, then locked", count(all, "bad_login") === 5 && count(all, "login_locked") === 2, all);
r = await tryPin("1234", `10.2.${run}.1`);
check("locked for the right PIN too", r.code === "login_locked", r);
all = await Promise.all(Array.from({ length: 40 }, () => tryPin("0000", `10.3.${run}.1`)));
check("40 guesses at the same moment: 5 get through", count(all, "bad_login") === 5 && count(all, "login_locked") === 35, all);
for (let i = 0; i < 4; i++) await tryPin("0000", `10.4.${run}.1`);
r = await tryPin("1234", `10.4.${run}.1`);
all = [];
for (let i = 0; i < 5; i++) all.push(await tryPin("0000", `10.4.${run}.1`));
check("the right PIN clears the wrong tries", r.status === 200 && count(all, "bad_login") === 5, all);
all = [];
for (let i = 0; i < 24; i++) all.push(...(await Promise.all(Array.from({ length: 5 }, () => tryPin("0000", `10.5.${run}.${i}`)))));
check("a guesser with many addresses gets 100 tries a day", all.some((x) => x.code === "login_locked") && count(all, "bad_login") <= 90, [count(all, "bad_login"), count(all, "login_locked")]);
r = await tryPin("1234", `10.6.${run}.1`);
check("then new addresses are refused", r.code === "login_locked", r);
r = await tryPin("1234", `10.1.${run}.1`);
check("but the rider's own address still works", r.status === 200, r);
r = await tryPin("1234", `10.6.${run}.2`, "RD02");
check("and other riders are not affected", r.status === 200, r);
console.log(`\nAll ${passed} checks passed`);
