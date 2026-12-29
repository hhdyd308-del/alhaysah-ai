import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const source = "app/static";
const output = "dist";
const base = "/alhaysah-ai/";

await mkdir(output, { recursive: true });
await cp(source, output, { recursive: true });

const read = async (file) => readFile(join(output, file), "utf8");
const write = async (file, value) => writeFile(join(output, file), value);

let html = await read("index.html");
html = html
  .replaceAll('href="/', 'href="./')
  .replaceAll('src="/', 'src="./')
  .replace('navigator.serviceWorker.register("/sw.js")', 'navigator.serviceWorker.register("./sw.js")')
  .replace('<option value="auto">تلقائي — مزوّدات سحابية</option>', "")
  .replace('<option value="gemini">Google Gemini — سحابي</option>', "")
  .replace('<option value="groq">Groq GPT-OSS — سحابي</option>', "")
  .replace('<option value="cloudflare">Cloudflare — سحابي احتياطي</option>', "")
  .replace('<title>SwordGPT</title>', '<title>SwordGPT — معاينة محلية</title>');
await write("index.html", html);

const manifest = JSON.parse(await read("manifest.webmanifest"));
manifest.start_url = base;
manifest.scope = base;
manifest.name = "SwordGPT — معاينة محلية";
manifest.short_name = "SwordGPT";
await write("manifest.webmanifest", JSON.stringify(manifest, null, 2) + "\n");

let sw = await read("sw.js");
sw = sw.replace(
  'const APP_SHELL = [\n  "/",\n  "/index.html",\n  "/style.css",\n  "/app.js",\n  "/local-ai.js",\n  "/manifest.webmanifest",\n  "/icon.svg"\n];',
  'const APP_BASE = new URL("./", self.registration.scope).pathname;\nconst APP_SHELL = ["", "index.html", "style.css", "app.js", "local-ai.js", "manifest.webmanifest", "icon.svg"].map((path) => APP_BASE + path);'
);
sw = sw.replace('cache.put("/index.html", copy)', 'cache.put(APP_BASE + "index.html", copy)');
sw = sw.replace('caches.match("/index.html")', 'caches.match(APP_BASE + "index.html")');
sw = sw.replace('if (url.pathname.startsWith("/api/")) return;', 'if (url.pathname.startsWith(APP_BASE + "api/")) return;');
await write("sw.js", sw);

console.log("Built local-only GitHub Pages preview at dist/.");
