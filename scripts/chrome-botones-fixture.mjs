// Banco local de Sidebar real; no carga .env, API, DB ni servicios externos.
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { createServer } = await import(pathToFileURL(require.resolve("vite", { paths: [dirname(require.resolve("vitest/package.json"))] })));
const cacheDir = mkdtempSync(join(tmpdir(), "chrome-botones-"));
const mocks = {
  "next/link": "import{createElement}from'react';export default function Link({prefetch,scroll,...p}){return createElement('a',p)}",
  "next/image": "import{createElement}from'react';export default function Image({priority,fill,unoptimized,...p}){return createElement('img',p)}",
  "next/navigation": "export const usePathname=()=>'/studio/dashboard';export const useSearchParams=()=>new URLSearchParams();export const useRouter=()=>({push(){},replace(){},refresh(){}});",
};
const server = await createServer({
  root, configFile: false, envFile: false, cacheDir,
  css: { postcss: { plugins: [] } }, esbuild: { jsx: "automatic" },
  optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"] },
  resolve: { alias: { "@": root } },
  plugins: [{ name: "chrome-local", enforce: "pre",
    resolveId(id) {
      if (id in mocks) return "\0local:" + id;
      if (id.endsWith("/BandejaBadge") || id === "./BandejaBadge") return "\0badge";
    },
    load(id) {
      if (id.startsWith("\0local:")) return mocks[id.slice(7)];
      if (id === "\0badge") return "export function BandejaBadge(){return null}";
      const normal = id.replaceAll("\\", "/");
      if (process.argv.includes("--base") && normal.endsWith("/app/studio/(app)/_components/StudioSidebar.tsx")) {
        return execFileSync("git", ["show", "ab49993d8:app/studio/(app)/_components/StudioSidebar.tsx"], { cwd: root, encoding: "utf8" });
      }
      if (normal.startsWith(root.replaceAll("\\", "/")) && /\.[tj]sx?$/.test(normal)) {
        const text = readFileSync(id, "utf8");
        if (/^["']use server["'];?/m.test(text)) throw Error("El banco no admite acciones de servidor");
      }
    },
  }],
  server: { host: "127.0.0.1", port: 0 }, appType: "custom",
});
server.middlewares.use(async (req, res, next) => {
  if (req.url?.split("?")[0] !== "/") return next();
  res.setHeader("Content-Type", "text/html");
  res.end(await server.transformIndexHtml("/", `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app/globals.css"><link rel="stylesheet" href="/app/studio/studio.css"><style>@font-face{font-family:Nunito;src:url('/lib/font-files/nunito-sans-latin-wght.woff2')}@font-face{font-family:Sora;src:url('/lib/font-files/sora-latin-wght.woff2')}@font-face{font-family:'JetBrains Mono';src:url('/lib/font-files/jetbrains-mono-latin-wght.woff2')}@font-face{font-family:'Archivo Black';src:url('/lib/font-files/archivo-black-latin-400.woff2')}.studio-sys{--font-brand-display:'Archivo Black';--font-archivo:Nunito;--font-archivo-black:Sora;font-family:Nunito}body{margin:0}*{box-sizing:border-box}</style></head><body class="studio-sys"><div id="root"></div><script type="module">import React from 'react';import{createRoot}from'react-dom/client';import{ChromeBotonesFixture}from'/scripts/fixtures/chrome-botones.tsx';createRoot(document.getElementById('root')).render(React.createElement(ChromeBotonesFixture));</script></body></html>`));
});
await server.listen();
console.log(JSON.stringify({ url: server.resolvedUrls.local[0], base: process.argv.includes("--base"), pid: process.pid }));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, async () => { await server.close(); process.exit(0); });
