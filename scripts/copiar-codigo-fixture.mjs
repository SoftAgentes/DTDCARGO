// Ejecutar únicamente con relevo efectivo. Clipboard exclusivamente en memoria del contexto aislado.
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { createServer } = await import(pathToFileURL(require.resolve("vite", { paths: [dirname(require.resolve("vitest/package.json"))] })));
const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
if (execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).trim()) throw Error("Se requiere árbol limpio y SHA fijo");
const output = mkdtempSync(join(tmpdir(), "f17-copiar-"));
const mocks = {
  "next/link": "import{createElement}from'react';export default function Link({prefetch,scroll,...p}){return createElement('a',p)}",
  "@/lib/studio/privacidad-cn": "export function etiquetaDelCliente(s,oculto){return oculto?s.client_markbox:s.client_name}",
};
const server = await createServer({ root, configFile: false, envFile: false, cacheDir: join(output, "cache"),
  css: { postcss: { plugins: [] } }, esbuild: { jsx: "automatic" },
  optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"] },
  resolve: { alias: { "@": root } }, plugins: [{ name: "aislamiento", enforce: "pre",
    resolveId(id) {
      const normalized = id.replaceAll("\\", "/").replace(/\.[tj]sx?$/, "");
      const mock = Object.keys(mocks).find(k => id === k || k.startsWith("@/") && normalized.endsWith(k.slice(1)));
      if (mock) return "\0mock:" + mock;
      if (id === "../actions") return "\0acciones";
    },
    load(id) {
      if (id.startsWith("\0mock:")) return mocks[id.slice(6)];
      if (id === "\0acciones") return "export async function renombrarMarkboxAction(){throw Error('Acción bloqueada: fixture sin mutaciones')}";
      if (/\.[tj]sx?$/.test(id) && id.startsWith(root.replaceAll("\\", "/"))) {
        const source = readFileSync(id, "utf8");
        if (/^['\"]use server['\"]/m.test(source)) throw Error("Fuente servidor inesperada: " + id);
      }
    },
  }], server: { host: "127.0.0.1", port: 0 }, appType: "custom" });
server.middlewares.use(async (req, res, next) => {
  if (req.url?.split("?")[0] !== "/") return next();
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(await server.transformIndexHtml("/", `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app/globals.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>@font-face{font-family:Archivo;src:url('/lib/font-files/archivo-latin-wght.woff2');font-weight:100 900}@font-face{font-family:'Archivo Black';src:url('/lib/font-files/archivo-black-latin-400.woff2')}@font-face{font-family:'JetBrains Mono';src:url('/lib/font-files/jetbrains-mono-latin-wght.woff2');font-weight:100 800}.studio-sys{--font-archivo:Archivo;--font-archivo-black:'Archivo Black';font-family:var(--f-sans);background:var(--bg-base);color:var(--ink)}body{margin:0}*{box-sizing:border-box}section{margin-bottom:24px}</style></head><body class="studio-sys"><div id="root"></div><script type="module">import React from 'react';import{createRoot}from'react-dom/client';import{CopiarCodigoFixture}from'/scripts/fixtures/copiar-codigo.tsx';createRoot(document.getElementById('root')).render(React.createElement(CopiarCodigoFixture));</script></body></html>`));
});
await server.listen();
const { chromium, expect } = await import("@playwright/test");
let browser;
let completed = false;
const records = [], errors = [], external = [];
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.__copies = []; window.__mode = "success";
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText(text) {
      window.__copies.push(text);
      return new Promise((resolve, reject) => {
        window.__finish = () => window.__mode === "reject" ? reject(Error("Denegado ficticio")) : resolve();
      });
    } } });
  });
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  await context.route("**/*", route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external.push(route.request().url()); return route.abort();
  });
  const page = await context.newPage(); page.on("pageerror", e => errors.push(e.message));
  for (const theme of ["light", "dark"]) for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto(origin);
    await page.locator("body").evaluate((el, t) => el.dataset.theme = t, theme);
    await page.evaluate(() => document.fonts.ready);
    for (const [name, literal] of [["envio", "S-2026-FICTICIO-001"], ["factura", "F-FICTICIA-001"], ["mark", "DTD-8001"], ["contenedor", "CONT-FICTICIO-001"], ["largo", "CODIGO-FICTICIO".repeat(24)]]) {
      const section = page.locator(`[data-caso="${name}"]`), button = section.getByRole("button", { name: /^Copiar / });
      await page.mouse.move(0, 0);
      await button.focus();
      await page.waitForTimeout(250); // Medir reposo, después de las transiciones CSS de tema/hover.
      const visual = await button.evaluate(el => {
        const css = getComputedStyle(el), body = getComputedStyle(document.body), status = getComputedStyle(document.getElementById(el.getAttribute("aria-describedby")));
        const luminance = color => color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        const ratio = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        return { font: css.fontFamily, height: el.getBoundingClientRect().height, buttonContrast: ratio(css.color, css.backgroundColor), statusContrast: ratio(status.color, body.backgroundColor) };
      });
      expect(visual.height).toBeGreaterThanOrEqual(44);
      expect(visual.font).toContain("Archivo");
      expect(visual.buttonContrast).toBeGreaterThanOrEqual(4.5);
      expect(visual.statusContrast).toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press("Enter");
      await expect(button).toBeFocused(); await expect(section.locator('[role="status"]')).toHaveText("Copiando…");
      const attempts = await page.evaluate(() => window.__copies.length);
      await page.keyboard.press("Enter");
      expect(await page.evaluate(() => window.__copies.length)).toBe(attempts);
      expect(await page.evaluate(() => window.__copies.at(-1))).toBe(literal);
      await page.evaluate(() => window.__finish());
      await expect(section.locator('[role="status"]')).toHaveText("Copiado");
      await page.evaluate(() => window.__mode = "reject"); await button.click(); await page.evaluate(() => window.__finish());
      await expect(section.getByRole("textbox")).toHaveValue(literal);
      await page.keyboard.press("Tab"); await expect(section.getByRole("textbox")).toBeFocused();
      expect(await section.getByRole("textbox").evaluate(el => el.selectionEnd - el.selectionStart)).toBe(literal.length);
      await page.evaluate(() => window.__mode = "success"); await button.click(); await page.evaluate(() => window.__finish());
      await expect(section.locator('[role="status"]')).toHaveText("Copiado");
      expect(await section.locator("button button").count()).toBe(0);
      records.push({ theme, width, name, visual, overflow: await section.evaluate(el => el.scrollWidth > el.clientWidth) });
    }
    await expect(page.getByLabel("Selecciones de fila")).toHaveText("0");
    await expect(page.locator('[data-caso="ausente"] button')).toHaveCount(0);
    await page.locator('[data-caso="mark"] button[aria-haspopup="dialog"]').click();
    await expect(page.getByRole("dialog")).toBeVisible(); await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const copy = page.locator('[data-caso="factura"]').getByRole("button");
    await page.evaluate(() => Reflect.deleteProperty(navigator, "clipboard"));
    await copy.click();
    await expect(page.locator('[data-caso="factura"] input')).toHaveValue("F-FICTICIA-001");
    if (width === 1280) {
      await page.locator("main").evaluate(el => el.style.zoom = "2");
      await copy.focus(); await page.keyboard.press("Enter");
      await expect(copy).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await page.locator("main").evaluate(el => el.style.zoom = "1");
    }
    await page.screenshot({ path: join(output, `${theme}-${width}.png`), fullPage: true });
  }
  expect(errors).toEqual([]); expect(external).toEqual([]);
  expect(records.filter(r => r.overflow)).toEqual([]);
  completed = true;
} finally {
  await browser?.close(); await server.close();
  const files = ["app/studio/_components/ui/CopiarCodigo.tsx", "app/studio/(app)/facturacion/[code]/page.tsx", "app/studio/(app)/tracking/[id]/_components/ShipmentHeader.tsx", "app/studio/(app)/clientes/_components/ClientDetailContent.tsx", "app/studio/(app)/clientes/_components/ShippingMarkChip.tsx", "app/studio/(app)/embarques/_components/EmbarquesClient.tsx", "scripts/fixtures/copiar-codigo.tsx", "scripts/copiar-codigo-fixture.mjs", "app/studio/studio.css", "app/globals.css", "app/studio/tokens.css", "lib/font-files/archivo-latin-wght.woff2", "lib/font-files/archivo-black-latin-400.woff2", "lib/font-files/jetbrains-mono-latin-wght.woff2"];
  const hashes = Object.fromEntries(files.map(f => [f, createHash("sha256").update(readFileSync(join(root, f))).digest("hex")]));
  const receipt = { sha, completed, records, errors, external, hashes, output, limits: "Tracking y chip reales; factura y contenedor composición focal. Sin sesión, consultas ni mutaciones reales. Clipboard en memoria." };
  writeFileSync(join(output, "recibo.json"), JSON.stringify(receipt, null, 2) + "\n");
  if (process.env.DTD_F17_EVIDENCE) { mkdirSync(process.env.DTD_F17_EVIDENCE, { recursive: true }); writeFileSync(join(process.env.DTD_F17_EVIDENCE, `${sha}.json`), JSON.stringify(receipt, null, 2) + "\n"); }
  console.log(JSON.stringify({ output, sha, cases: records.length }));
}
