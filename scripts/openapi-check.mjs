// Checks that /api/openapi.json describes every route in src/app/api, and nothing else.
// Start the app first, then: node scripts/openapi-check.mjs [http://localhost:3000]
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
const root = path.join(import.meta.dirname, "..", "src", "app", "api");
// For developers only, and the addresses that only WhatsApp (Meta) and Cashfree call.
const SKIP = new Set(["POST /api/dev/reset", "GET /api/whatsapp/webhook", "POST /api/whatsapp/webhook", "POST /api/payments/webhook"]);

const inCode = new Set();
for (const f of fs.readdirSync(root, { recursive: true })) {
  if (path.basename(f) !== "route.ts") continue;
  const url = "/api/" + path.dirname(f).split(path.sep).join("/").replace(/\[(\w+)\]/g, "{$1}");
  const src = fs.readFileSync(path.join(root, f), "utf8");
  for (const m of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    if (new RegExp(`export (const|async function|function) ${m}\\b|export \\{[^}]*\\b${m}\\b`).test(src)) inCode.add(`${m} ${url}`);
  }
}
const spec = await (await fetch(`${BASE}/api/openapi.json`)).json();
const inSpec = new Set(Object.entries(spec.paths).flatMap(([p, ops]) => Object.keys(ops).map((m) => `${m.toUpperCase()} ${p}`)));

const missing = [...inCode].filter((x) => !inSpec.has(x) && !SKIP.has(x));
const extra = [...inSpec].filter((x) => !inCode.has(x));
for (const x of missing) console.error(`✗ not described in src/server/openapi.ts: ${x}`);
for (const x of extra) console.error(`✗ described but there is no such route: ${x}`);
if (missing.length || extra.length) process.exit(1);
console.log(`✓ OpenAPI spec covers all ${inSpec.size} endpoints`);
