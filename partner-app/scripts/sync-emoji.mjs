// Copies the website's emoji library into the app, because the app is built on its own.
// Run it after changing src/lib/search/emoji-library.ts: npm run sync:emoji
import fs from "node:fs";
import path from "node:path";

const from = path.join(import.meta.dirname, "..", "..", "src", "lib", "search");
const to = path.join(import.meta.dirname, "..", "src", "emoji");
fs.mkdirSync(to, { recursive: true });
for (const file of ["emoji-library.ts", "loose-spelling.ts"]) {
  const note = `// Copied from src/lib/search/${file} by npm run sync:emoji. Change it there.\n`;
  fs.writeFileSync(path.join(to, file), note + fs.readFileSync(path.join(from, file), "utf8"));
}
