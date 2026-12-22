// Builds the browser version into the website (public/partner), served at /partner.
// Run it after changing the app: npm run build:web
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import "./sync-emoji.mjs";

const app = path.join(import.meta.dirname, "..");
const out = path.join(app, "..", "public", "partner");
execSync("npx expo export --platform web --output-dir dist --clear", { cwd: app, stdio: "inherit", env: { ...process.env, KART_WEB_BUILD: "1", EXPO_NO_TELEMETRY: "1" } });
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(app, "dist"), out, { recursive: true });
fs.copyFileSync(path.join(app, "assets", "icon.png"), path.join(out, "icon.png"));
fs.writeFileSync(
  path.join(out, "manifest.webmanifest"),
  JSON.stringify({
    name: "Pakkinti Basket Partner",
    short_name: "Basket Partner",
    description: "For Pakkinti Basket delivery riders and stores.",
    start_url: "/partner",
    scope: "/partner",
    display: "standalone",
    background_color: "#0E9F4F",
    theme_color: "#0E9F4F",
    icons: [{ src: "/partner/icon.png", sizes: "1024x1024", type: "image/png", purpose: "any" }],
  }),
);
const page = path.join(out, "index.html");
const head = [
  '<link rel="manifest" href="/partner/manifest.webmanifest">',
  '<link rel="apple-touch-icon" href="/partner/icon.png">',
  '<meta name="theme-color" content="#0E9F4F">',
  '<meta name="robots" content="noindex">',
].join("");
fs.writeFileSync(page, fs.readFileSync(page, "utf8").replace("</head>", `${head}</head>`));
console.log(`Browser version written to ${out}`);
