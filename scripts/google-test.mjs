// "Continue with Google", against stand-ins for Google and Message Central that this script runs on
// port 4011 (or FAKE_PORT). Start the app like this, then run: node scripts/google-test.mjs
//   SAMPLE_DATA=on NEXT_PUBLIC_SITE_URL=http://localhost:3000 GOOGLE_TOKEN_URL=http://localhost:4011/token \
//   GOOGLE_CLIENT_ID=gid GOOGLE_CLIENT_SECRET=gsecret MESSAGECENTRAL_API_URL=http://localhost:4011/sms \
//   MESSAGECENTRAL_CUSTOMER_ID=C-1 MESSAGECENTRAL_PASSWORD=pw npm run dev
// With --demo it checks instead that Google login is off: start the app without the MESSAGECENTRAL_ settings.
import { createHash, randomBytes } from "node:crypto";
import http from "node:http";

const BASE = process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const SITE = process.env.SITE ?? BASE; // the NEXT_PUBLIC_SITE_URL the app was built with
let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`, cond || extra === undefined ? "" : JSON.stringify(extra));
}
const b64 = (x) => Buffer.from(x).toString("base64url");
const hash = (v) => createHash("sha256").update(v).digest("base64url");

// ---------- Stand-ins ----------
const grants = new Map(); // Google's one-time code -> { challenge, claims }
let sent = 0;
const fake = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const url = new URL(req.url, "http://x");
  const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (url.pathname === "/token") {
    const p = new URLSearchParams(raw);
    const g = grants.get(p.get("code"));
    grants.delete(p.get("code"));
    if (p.get("client_secret") !== "gsecret") return send(401, { error: "invalid_client" });
    if (!g || hash(p.get("code_verifier")) !== g.challenge || p.get("redirect_uri") !== `${SITE}/api/auth/google/callback`) return send(400, { error: "invalid_grant" });
    return send(200, { id_token: `${b64("{}")}.${b64(JSON.stringify(g.claims))}.x` });
  }
  if (url.pathname.endsWith("/token")) return send(200, { status: 200, token: "T" });
  if (url.pathname.endsWith("/send")) return send(200, { responseCode: 200, data: { verificationId: String(++sent), responseCode: "200", timeout: "60" } });
  const good = url.searchParams.get("code") === "482913";
  send(200, { responseCode: good ? 200 : 702, data: { responseCode: good ? "200" : "702", verificationStatus: good ? "VERIFICATION_COMPLETED" : "" } });
});
await new Promise((r) => fake.listen(process.env.FAKE_PORT || 4011, r));

const call = async (method, path, body, token) => {
  const res = await fetch(BASE + path, { method, redirect: "manual", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, location: res.headers.get("location"), data: await res.json().catch(() => null) };
};
const code = (r) => r.data?.error?.code;
const newPhone = () => "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

const claimsOf = (sub, more) => ({ iss: "https://accounts.google.com", aud: "gid", sub, exp: Math.floor(Date.now() / 1000) + 3600, email: `${sub}@gmail.com`, email_verified: true, name: "Lakshmi", ...more });
/** The trip to Google and back, up to the code in the hands of the page or app. */
async function trip(sub, { to = "web", more } = {}) {
  const verifier = b64(randomBytes(32));
  const start = await call("GET", `/api/auth/google/start?to=${to}&challenge=${hash(verifier)}`);
  const q = new URL(start.location).searchParams;
  const gcode = b64(randomBytes(12));
  grants.set(gcode, { challenge: q.get("code_challenge"), claims: claimsOf(sub, more) });
  const back = await call("GET", `/api/auth/google/callback?code=${gcode}&state=${encodeURIComponent(q.get("state"))}`);
  const b = new URL(back.location);
  return { verifier, start, back, body: { code: b.searchParams.get("code"), state: b.searchParams.get("state"), verifier } };
}
const google = async (sub, o) => call("POST", "/api/auth/google", (await trip(sub, o)).body);
async function phoneLogin(phone, joinToken) {
  const s = await call("POST", "/api/auth/send-otp", { phone });
  return call("POST", "/api/auth/verify-otp", { phone, otp: "482913", otpToken: s.data?.otpToken, joinToken });
}

try {
  if (process.argv.includes("--demo")) {
    let r = await call("GET", "/api/auth/options");
    check("codes on screen: the button is not offered", r.data.google === false, r.data);
    r = await call("GET", `/api/auth/google/start?to=web&challenge=${hash("x")}`);
    check("codes on screen: Google login is refused", r.status === 503 && code(r) === "login_off", r);
    r = await call("POST", "/api/auth/google", { code: "a", state: "b", verifier: "c" });
    check("codes on screen: also at the last step", r.status === 503, r);
  } else {
    const run = randomBytes(5).toString("hex");
    const ann = `ann-${run}`;
    let r = await call("GET", "/api/auth/options");
    check("the button is offered", r.data.google === true, r.data);
    r = await call("GET", "/api/app/config?platform=android");
    check("the app is told too", r.data.login.google === true, r.data.login);

    const t = await trip(ann);
    const q = new URL(t.start.location);
    check("goes to Google", q.origin === "https://accounts.google.com" && q.searchParams.get("client_id") === "gid" && q.searchParams.get("redirect_uri") === `${SITE}/api/auth/google/callback`, t.start);
    check("comes back to the website", t.back.location.startsWith(`${SITE}/login/google?`), t.back);
    r = await call("POST", "/api/auth/google", { ...t.body, verifier: b64(randomBytes(32)) });
    check("a caught code is useless without the secret", r.status === 400 && code(r) === "google_expired", r);
    r = await call("POST", "/api/auth/google", t.body);
    check("first time: asks for the phone, no login yet", r.status === 200 && r.data.needPhone === true && !r.data.token && r.data.email === `${ann}@gmail.com`, r);
    const { joinToken } = r.data;
    check("the waiting ticket is not a login", (await call("GET", "/api/auth/me", undefined, joinToken)).data.user === null);
    r = await call("POST", "/api/auth/google", t.body);
    check("Google's code works once", code(r) === "google_expired", r);

    const phone = newPhone();
    const s = await call("POST", "/api/auth/send-otp", { phone });
    r = await call("POST", "/api/auth/verify-otp", { phone, otp: "111111", otpToken: s.data.otpToken, joinToken });
    check("a wrong SMS code links nothing", code(r) === "otp_wrong" && (await google(ann)).data.needPhone === true, r);
    r = await call("POST", "/api/auth/verify-otp", { phone, otp: "482913", otpToken: s.data.otpToken, joinToken });
    check("the right code logs in and links", r.status === 200 && r.data.linked === true && r.data.user.phone === phone, r);
    check("name and email are filled in", r.data.user.name === "Lakshmi" && r.data.user.email === `${ann}@gmail.com`, r.data);
    const { id } = r.data.user;

    const before = sent;
    r = await google(ann);
    check("next time Google is enough, with no SMS", r.data.needPhone === false && r.data.user.id === id && sent === before, r);
    check("that login works", (await call("GET", "/api/auth/me", undefined, r.data.token)).data.user?.phone === phone);

    for (const [to, start] of [["webapp", `${SITE}/app/google?`], ["app", "pakkintibasket://google?"]]) {
      const x = await trip(ann, { to });
      check(`${to}: comes back to the right place`, x.back.location.startsWith(start), x.back);
      check(`${to}: logs in`, (await call("POST", "/api/auth/google", x.body)).data.user?.id === id);
    }

    // An existing customer, who typed someone else's email in the profile
    const bobPhone = newPhone();
    r = await phoneLogin(bobPhone);
    const bob = r.data;
    check("plain phone login still works", r.status === 200 && bob.linked === false, r);
    await call("PATCH", "/api/me", { name: "Bob", email: `carl-${run}@gmail.com` }, bob.token);
    r = await google(`carl-${run}`);
    check("a typed profile email opens nothing", r.data.needPhone === true, r);
    const eePhone = newPhone();
    const eeOld = (await phoneLogin(eePhone, (await google(`ee-old-${run}`)).data.joinToken)).data;
    const bobTicket = (await google(`bob-${run}`)).data.joinToken;
    const eeTicket = (await google(`ee-new-${run}`)).data.joinToken;
    await new Promise((d) => setTimeout(d, 31_000)); // the wait between two codes for one number
    r = await phoneLogin(bobPhone, bobTicket);
    check("links to the account the phone already had, and keeps its name", r.data.linked && r.data.user.id === bob.user.id && r.data.user.name === "Bob", r);
    r = await phoneLogin(eePhone, eeTicket);
    check("a new Google account takes the place of the old one", (await google(`ee-new-${run}`)).data.user?.id === eeOld.user.id && (await google(`ee-old-${run}`)).data.needPhone === true, r);

    r = await phoneLogin(newPhone(), "forged.ticket");
    check("a forged ticket links nothing", r.status === 200 && r.data.linked === false, r);
    r = await phoneLogin(newPhone(), bob.token);
    check("a login token is no ticket", r.status === 200 && r.data.linked === false, r);

    // Answers that must not be believed
    const bad = [["another app's login", { aud: "other" }], ["another issuer", { iss: "https://evil.example" }], ["an old answer", { exp: 1 }], ["no account number", { sub: "" }]];
    for (const [what, more] of bad) check(`refused: ${what}`, code(await google(ann, { more })) === "google_failed");
    check("refused: an unconfirmed email", code(await google(ann, { more: { email_verified: false } })) === "google_no_email");

    r = await call("GET", "/api/auth/google/start?to=https://evil.example&challenge=" + hash("x"));
    check("can't be sent to another site", r.status === 400, r);
    r = await call("GET", "/api/auth/google/callback?code=x&state=forged");
    check("a forged return goes nowhere but home", r.location === `${SITE}/login/google?error=expired`, r);
    const st = new URL((await trip(ann, { to: "app" })).start.location).searchParams.get("state");
    r = await call("GET", `/api/auth/google/callback?error=access_denied&state=${encodeURIComponent(st)}`);
    check("closing Google's page goes back with a reason", r.location === "pakkintibasket://google?error=cancelled", r);

    const me = (await google(ann)).data.token;
    r = await call("DELETE", "/api/me?confirm=true&forfeitWallet=true", undefined, me);
    check("deleting the account removes the Google login", r.status === 200 && (await google(ann)).data.needPhone === true, r);
  }
} finally {
  fake.close();
  fake.closeAllConnections();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
