// Copies what the app shares with the website into src/data/*.json: the Telugu
// dictionary and the recipe kits. Run `npm run sync` after changing those on the website.
import { build } from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(app, "..");
const out = join(mkdtempSync(join(tmpdir(), "kart-sync-")), "bundle.mjs");

await build({
  stdin: {
    contents: `
      export { te } from "@/lib/i18n/te";
      export { KITS, COLLECTIONS } from "@/lib/data/recipes";
      export { RECIPE_VIDEOS } from "@/lib/data/recipe-videos";`,
    resolveDir: site,
    loader: "ts",
  },
  alias: { "@": join(site, "src") },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  logLevel: "error",
});

const { te, KITS, COLLECTIONS, RECIPE_VIDEOS } = await import(pathToFileURL(out).href);
const save = (name, data) => writeFileSync(join(app, "src/data", name), JSON.stringify(data, null, 1) + "\n");
save("telugu.json", te);
save("recipes.json", {
  collections: COLLECTIONS,
  kits: KITS.map(({ keys, ...k }) => ({ ...k, video: RECIPE_VIDEOS[k.slug] ?? null })),
});
console.log(`Synced ${Object.keys(te).length} Telugu texts and ${KITS.length} recipe kits.`);
