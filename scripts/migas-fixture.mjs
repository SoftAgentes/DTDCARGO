import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";

// Fixture aislado: solo se ejecuta tras relevo; no auth, DB, clipboard ni acciones.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dependencies = process.env.DTD_F16_DEPENDENCIES || resolve(root, "../rebrand-sistema-continuo");
const require = createRequire(join(dependencies, "package.json"));
const viteEntry = require.resolve("vite", { paths: [dirname(require.resolve("vitest/package.json"))] });
const { build } = createRequire(viteEntry)("esbuild");
const { chromium, expect } = require("@playwright/test");
const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
if (execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).trim()) throw Error("El fixture exige árbol limpio y SHA fijo");
const output = mkdtempSync(join(tmpdir(), "f16-migas-"));
const source = "scripts/fixtures/migas.tsx";
const bundled = await build({
  stdin: { contents: `export {MigasFixture} from ${JSON.stringify(join(root, source))}`, resolveDir: root, loader: "tsx" },
  outfile: join(output, "fixture.cjs"), bundle: true, write: false, format: "cjs",
  platform: "node", packages: "external", jsx: "automatic",
  plugins: [{ name: "fixture-local", setup(b) {
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: "link", namespace: "fixture" }));
    b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: "import React from 'react';export default function Link({prefetch,scroll,...props}){return React.createElement('a',props)}", loader: "js", resolveDir: root }));
    b.onResolve({ filter: /^@\// }, args => {
      const absolute = join(root, args.path.slice(2));
      const file = [absolute, `${absolute}.ts`, `${absolute}.tsx`, join(absolute, "index.ts"), join(absolute, "index.tsx")]
        .find(candidate => existsSync(candidate) && statSync(candidate).isFile());
      if (!file) throw Error(`Fuente ausente: ${args.path}`);
      return { path: file };
    });
  } }],
});
// React externo usa únicamente dependencias existentes con lockfile coincidente.
if (!readFileSync(join(root, "pnpm-lock.yaml")).equals(readFileSync(join(dependencies, "pnpm-lock.yaml")))) throw Error("Lockfile distinto");
const Module = require("node:module");
const mod = new Module(join(dependencies, "fixture-f16.cjs"));
mod.filename = join(dependencies, "fixture-f16.cjs"); mod.paths = Module._nodeModulePaths(dependencies);
mod._compile(bundled.outputFiles.find(f => f.path.endsWith(".cjs")).text, mod.filename);
const { renderToStaticMarkup } = require("react-dom/server");
const React = require("react");
const content = renderToStaticMarkup(React.createElement(mod.exports.MigasFixture));
const css = bundled.outputFiles.find(f => f.path.endsWith(".css"))?.text || "";
const tokens = readFileSync(join(root, "app/studio/tokens.css"), "utf8");
const fonts = new Map([
  ["/nunito.woff2", join(root, "lib/font-files/nunito-sans-latin-wght.woff2")],
  ["/sora.woff2", join(root, "lib/font-files/sora-latin-wght.woff2")],
]);
const parents = new Set(["/studio/facturacion", "/studio/cotizador", "/studio/tracking", "/studio/admin/agentes"]);
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://fixture.local");
  if (req.method !== "GET") { res.writeHead(405); return res.end(); }
  if (fonts.has(url.pathname)) { res.setHeader("Content-Type", "font/woff2"); return res.end(readFileSync(fonts.get(url.pathname))); }
  if (url.pathname !== "/" && !parents.has(url.pathname)) { res.writeHead(404); return res.end(); }
  const destination = parents.has(url.pathname);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${tokens}\n${css}\n@font-face{font-family:FixtureNunito;src:url('/nunito.woff2');font-weight:200 1000}@font-face{font-family:FixtureSora;src:url('/sora.woff2');font-weight:100 800}.studio-sys{--f-sans:FixtureNunito;--f-display:FixtureSora;background:var(--bg-base);color:var(--ink)}body{margin:0}section{margin-bottom:var(--s-6)}</style></head><body class="studio-sys" data-theme="${url.searchParams.get("tema") === "dark" ? "dark" : "light"}">${destination ? '<h1>Padre ficticio</h1>' : content}</body></html>`);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const errors = [], external = [], records = [];
function contraste(a, b) {
  const luminancia = color => {
    const rgb = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
      const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const x = luminancia(a), y = luminancia(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
try {
  const page = await browser.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external.push(route.request().url()); return route.abort();
  });
  for (const theme of ["light", "dark"]) for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 740 }); await page.goto(`${origin}/?tema=${theme}`);
    await page.evaluate(() => document.fonts.ready);
    for (const index of [0, 1, 2, 3, "largo", "tracking-real"]) {
      const section = page.locator(`[data-caso="${index}"]`), nav = section.getByRole("navigation");
      await expect(nav).toHaveAccessibleName("Ruta de navegación");
      await expect(nav.getByRole("link")).toHaveCount(1);
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
      const metrics = await nav.evaluate(el => {
        const box = el.getBoundingClientRect(), current = el.querySelector('[aria-current="page"]');
        const link = el.querySelector("a"), rect = link.getBoundingClientRect();
        return { rootOverflow: document.documentElement.scrollWidth > innerWidth + 1,
          navOverflow: el.scrollWidth > box.width + 1, currentText: current.textContent,
          linkHeight: rect.height, linkWidth: rect.width, ink: getComputedStyle(link).color,
          background: getComputedStyle(document.body).backgroundColor,
          font: getComputedStyle(link).fontFamily, href: link.getAttribute("href") };
      });
      expect(metrics.rootOverflow).toBe(false); expect(metrics.navOverflow).toBe(false);
      expect(metrics.linkHeight).toBeGreaterThanOrEqual(44); expect(metrics.linkWidth).toBeGreaterThanOrEqual(44);
      const contrast = contraste(metrics.ink, metrics.background); expect(contrast).toBeGreaterThanOrEqual(4.5);
      await nav.getByRole("link").focus(); await expect(nav.getByRole("link")).toBeFocused();
      const focus = await nav.getByRole("link").evaluate(el => ({ style: getComputedStyle(el).outlineStyle, width: getComputedStyle(el).outlineWidth, color: getComputedStyle(el).outlineColor }));
      expect(focus.style).not.toBe("none");
      const focusContrast = contraste(focus.color, metrics.background); expect(focusContrast).toBeGreaterThanOrEqual(3);
      records.push({ theme, width, index, ...metrics, contrast, focus, focusContrast });
    }
    const protectedHeader = page.locator('[data-caso="tracking-real"]');
    await expect(protectedHeader).not.toContainText("Nombre reservado ficticio");
    await expect(page.locator('[data-caso="tracking-visible"]')).toContainText("Nombre reservado ficticio");
    await page.screenshot({ path: join(output, `${theme}-${width}.png`), fullPage: true });
  }
  // Enter prueba el ancla HTTP nativa del adaptador; no acredita foco del router Next.
  await page.goto(origin);
  for (const index of [0, 1, 2, 3]) {
    await page.keyboard.press("Tab"); await expect(page.locator(`[data-caso="${index}"]`).getByRole("link")).toBeFocused();
    await page.keyboard.press("Tab"); await expect(page.locator(`[data-caso="${index}"]`).getByRole("button")).toBeFocused();
  }
  await page.goto(origin); await page.keyboard.press("Tab");
  await page.keyboard.press("Enter"); await expect(page).toHaveURL(`${origin}/studio/facturacion`);
  expect(errors).toEqual([]); expect(external).toEqual([]);
  const files = [source, "scripts/migas-fixture.mjs", "app/studio/_components/ui/Migas.tsx", "app/studio/_components/ui/Migas.module.css", "app/studio/(app)/tracking/[id]/_components/ShipmentHeader.tsx"];
  const hashes = Object.fromEntries(files.map(f => [f, createHash("sha256").update(readFileSync(join(root, f))).digest("hex")]));
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, "report.json"), JSON.stringify({ sha, records, errors, external, hashes, limits: "Fixture SSR estático con ancla adaptada; sin hidratación/router Next, auth/DB, clipboard, zoom nativo ni lector manual" }, null, 2));
  console.log(`PASÓ ${records.length} observaciones; ${join(output, "report.json")}`);
} finally { await browser.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); }
