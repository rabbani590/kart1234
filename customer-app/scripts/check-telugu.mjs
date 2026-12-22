// Lists app texts that have no Telugu yet. Add them to src/data/telugu-app.json.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "../src");
const json = (f) => JSON.parse(readFileSync(join(src, "data", f), "utf8"));
const te = { ...json("telugu.json"), ...json("telugu-app.json") };
const missing = new Set();
const add = (s) => s && /[A-Za-z]{2}/.test(s) && !(s in te) && missing.add(s);
const text = /"((?:[^"\\]|\\.)*)"/g;

for (const f of readdirSync(src, { recursive: true })) {
  if (!/\.tsx?$/.test(f)) continue;
  const code = readFileSync(join(src, f), "utf8");
  // t("..."), and both sides of t(x ? "..." : "...")
  for (const m of code.matchAll(/(?<![\w.])t\(((?:[^()"]|"(?:[^"\\]|\\.)*"|\([^()]*\))*)\)/g)) {
    const arg = m[1].split(/,\s*\{/)[0].replace(/[=!]==\s*"[^"]*"/g, "");
    for (const s of arg.matchAll(text)) add(s[1]);
  }
  for (const m of code.matchAll(/(?:setError|setDeleteError)\("((?:[^"\\]|\\.)*)"\)/g)) add(m[1]);
  for (const m of code.matchAll(/\b(?:label|title|note|text|error): "((?:[^"\\]|\\.)*)"/g)) add(m[1]);
  for (const m of code.matchAll(/&& "((?:[^"\\]|\\.)*)"/g)) add(m[1]);
  if (f.endsWith("help.tsx")) for (const m of code.split("export default")[0].matchAll(/^ {2}\["(.*?)", "(.*?)"\],$/gm)) add(m[1]), add(m[2]);
  for (const m of code.matchAll(/const (?:REASONS|IDEAS) = \[(.*?)\]/g)) for (const s of m[1].matchAll(text)) add(s[1]);
}
for (const s of missing) console.log(s);
console.log(`\n${missing.size} texts without Telugu.`);
process.exitCode = missing.size ? 1 : 0;
