// Copies what the app shares with the website, so both always agree:
//   src/data/telugu.json, recipes.json   the Telugu dictionary and the recipe kits
//   src/lib/website.js                   Kart AI, spoken and written lists, festivals, mandi rates, farmers,
//                                        delivery times, ordering with neighbours, sizes and add-ons of local shops,
//                                        filters, complaints, monthly ration
//   src/lib/list-reader.js               the page that reads a photo of a list (runs in a hidden web view)
// Run `npm run sync` after changing those on the website.
import { build } from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..");
const site = join(app, "..");
const alias = { "@": join(site, "src") };
// The app always talks to the live site, so it gets no invented farmers or market rates.
const define = { "process.env.NEXT_PUBLIC_SAMPLE_DATA": '"off"' };
const tmp = join(mkdtempSync(join(tmpdir(), "kart-sync-")), "bundle.mjs");

// 1. Data
await build({
  stdin: {
    contents: `
      export { te } from "@/lib/i18n/te";
      export { KITS, COLLECTIONS } from "@/lib/data/recipes";
      export { RECIPE_VIDEOS } from "@/lib/data/recipe-videos";`,
    resolveDir: site,
    loader: "ts",
  },
  alias, define, bundle: true, format: "esm", platform: "node", outfile: tmp, logLevel: "error",
});
const { te, KITS, COLLECTIONS, RECIPE_VIDEOS } = await import(pathToFileURL(tmp).href);
const save = (name, data) => writeFileSync(join(app, "src/data", name), JSON.stringify(data, null, 1) + "\n");
save("telugu.json", te);
save("recipes.json", { collections: COLLECTIONS, kits: KITS.map((k) => ({ ...k, video: RECIPE_VIDEOS[k.slug] ?? null })) });

// 2. Shared code. The website's catalogue, dictionary and recipes are swapped for the app's own copies.
const swapped = /^@\/lib\/(api|i18n\/te|data\/(products|recipes))$/;
await build({
  stdin: {
    contents: `
      export { ask, welcome, picksTotal, boughtTogether, readSpoken, readList, readListLine } from "@/lib/ai/assistant";
      export { festivalCalendar, festivalDateLabel, upcomingFestivals } from "@/lib/data/festivals";
      export { istDate, MANDI_GROUPS, perKg } from "@/lib/data/mandi";
      export { FARMS, farmByBrand } from "@/lib/data/farms";
      export { canWrite, COMPLAINT_PHOTOS, COMPLAINT_STATUS_LABEL, COMPLAINT_TEXT_MAX, COMPLAINT_TOPICS, topicOf } from "@/lib/complaints";
      export { applyFilters, FILTER_SORTS, filterChoices, filtersOn, NO_FILTERS } from "@/lib/filters";
      export { clockIST, MAX_HOMES, MIN_ITEMS, OPEN_MINUTES, sharedDelivery, sharesDelivery, waitsForNeighbours } from "@/lib/together";
      export { DELIVERY_FEE, FREE_DELIVERY_ABOVE } from "@/lib/pricing";
      export { openWindows, orderSlotLabel, slotDate } from "@/lib/delivery-slot";
      export { HEALTHY, healthyOf, NOT_MEDICAL_DISH, nutritionLine, splitAddons } from "@/lib/healthy";
      export { addDays, DAY_STATES, dayText, EVERY_DAY, weekday, WEEKDAYS, weekdaysText } from "@/lib/repeats";
      export { baseId, hasOptions, lineId, pickedItem, shopIdOf, usualSize } from "@/lib/shops";
      export { fits, fitsAll, hasFacts, inPack, LOW_SODIUM_MG, LOW_SUGAR_G, NEEDS, NOT_MEDICAL, NUTRIENTS, PER_LABEL, per100, proteinPer10 } from "@/lib/nutrition";
      export { GOALS, groceryList, kitFit, makeWeek, MAX_DISHES, MAX_PLATES, newPlate, PLAN_MEALS, PLATE_KINDS, plateChoices, plateKind, platesList, suggestDishes } from "@/lib/diet-plan";
      export { swapsFor } from "@/lib/swaps";
      export { isFood } from "@/lib/is-food";
      export { makeRation, RATION_PEOPLE } from "@/lib/ration";
      export { setProducts } from "@/lib/data/products";`,
    resolveDir: site,
    loader: "ts",
  },
  plugins: [{
    name: "app-data",
    setup(b) {
      b.onResolve({ filter: swapped }, () => ({ path: join(here, "website-shim.ts") }));
      b.onResolve({ filter: /src\/data\/.*\.json$/ }, (a) => ({ path: "../data/" + a.path.split("/").pop(), external: true }));
    },
  }],
  alias, define, bundle: true, format: "esm", target: ["es2022", "safari15"], charset: "utf8", outfile: join(app, "src/lib/website.js"), logLevel: "error",
  banner: { js: "// Made by `npm run sync` from the website's code. Don't edit; types are in website.d.ts." },
});

// 3. The list reader, as one HTML page
const page = await build({
  stdin: {
    contents: `
      import { readListPhoto } from "@/lib/ai/list-photo";
      const send = (m) => (window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(JSON.stringify(m)) : parent.postMessage({ kartList: m }, location.origin === "null" ? "*" : location.origin));
      window.readKartList = async (photo, langs) => {
        try {
          const bytes = Uint8Array.from(atob(photo), (c) => c.charCodeAt(0));
          send({ text: await readListPhoto(new Blob([bytes]), langs, (progress) => send({ progress })) });
        } catch (e) {
          send({ failed: String(e) });
        }
      };
      send({ ready: true });`,
    resolveDir: site,
    loader: "js",
  },
  alias, define, bundle: true, minify: true, format: "iife", platform: "browser", write: false, logLevel: "error",
});
const html = `<!doctype html><meta charset="utf-8"><script>${page.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`;
writeFileSync(join(app, "src/lib/list-reader.js"), "// Made by `npm run sync` from src/lib/ai/list-photo.ts of the website. Don't edit.\nexport const LIST_READER = " + JSON.stringify(html) + ";\n");
writeFileSync(join(app, "src/lib/list-reader.d.ts"), "export const LIST_READER: string;\n");

console.log(`Synced ${Object.keys(te).length} Telugu texts, ${KITS.length} recipe kits, the shared code and the list reader.`);
