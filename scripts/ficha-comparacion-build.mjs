/** Construye HTML local autocontenido; no abre servicios ni accede a datos reales. */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
const root = process.cwd(), req = createRequire(path.join(root, "package.json"));
const out = path.resolve(process.argv[2] ?? ".harness/progress/task_141fa7fa949d/muestra");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ficha-comparacion-"));
const panels = "app/studio/(app)/tracking/[id]/_components";
for (const file of ["ShipmentDataPanel.tsx", "ShipmentPlanPanel.tsx", "ShipmentExamples.module.css", "cliente-identidad.ts"]) {
  fs.writeFileSync(path.join(temp, file), execFileSync("git", ["show", `76e1566cd:${panels}/${file}`]));
}
const { build } = await import(pathToFileURL(req.resolve("vite", { paths: [path.dirname(req.resolve("vitest/package.json"))] })));
const react = (await import(pathToFileURL(req.resolve("@vitejs/plugin-react")))).default;
const acciones = "export async function updateShipment(){return {ok:false,error:'Muestra local: sin escritura'}};export const updateShipmentPlan=updateShipment;export const updateShipmentSinUbicacion=updateShipment;";
const result = await build({ define: { "process.env.NODE_ENV": JSON.stringify("production") }, configFile: false, envDir: temp, root, logLevel: "warn", plugins: [{ name: "ficha-local", enforce: "pre", resolveId(id, importer) {
  if (["../actions", "../datos-reservados-actions"].includes(id) && (importer?.includes("tracking/") || importer?.startsWith(temp))) return "\0fixture:acciones";
  if (id === "./ChangeDestinationModal") return "\0fixture:modal";
  if (id === "fixture:antes-datos") return path.join(temp, "ShipmentDataPanel.tsx");
  if (id === "fixture:antes-plan") return path.join(temp, "ShipmentPlanPanel.tsx");
}, load(id) {
  if (id === "\0fixture:acciones") return acciones;
  if (id === "\0fixture:modal") return "export const ChangeDestinationModal=()=>null;";
} }, react()], resolve: { alias: { "@": root, react: path.join(root,"node_modules/react"), "react-dom": path.join(root,"node_modules/react-dom") } }, build: { write: false, sourcemap: false, minify: true, cssCodeSplit: false, lib: { entry: path.join(root,"scripts/fixtures/ficha-comparacion.tsx"), name: "FichaComparacion", formats: ["iife"] } } });
const outputs = (Array.isArray(result) ? result : [result]).flatMap(r => r.output);
const js = outputs.filter(o => o.type === "chunk").map(o => o.code).join("\n");
const css = outputs.filter(o => o.type === "asset" && o.fileName.endsWith(".css")).map(o => String(o.source)).join("\n");
const escape = s => s.replaceAll("</script", "<" + String.fromCharCode(92) + "/script");
const doc = '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body><div id="root"></div><script>window.fichaConfig=CONFIG;</script><script>'+escape(js)+'</script></body></html>';
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ficha · comparación local</title><style>body{font:16px system-ui;margin:16px;color:#18243b;background:#fff}label{display:inline-block;margin:8px}select{font:inherit}iframe{width:100%;border:0;min-height:1400px}#comparacion{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,500px),1fr));gap:16px}article{min-width:0}h2{font-size:18px}</style><h1>Datos y Plan · antes / después</h1><p>Registros ficticios. Antes: 76e1566cd · Después: d439b0c3b. Ficha propuesta; pendiente de veredicto y aceptación. Acciones sustituidas en memoria, sin escrituras.</p><label>Caso <select id="caso"><option value="lectura">Lectura completa</option><option value="privado">Privacidad</option><option value="cero">Cero y zona China</option><option value="ausente">Ausentes</option><option value="contenedor">Contenedor con corrección</option><option value="sinCorreccion">Contenedor sin corrección</option><option value="editable">Edición fuera</option></select></label><label>Tema <select id="tema"><option value="light">Claro</option><option value="dark">Oscuro</option></select></label><label>Vista <select id="vista"><option value="compact">Compacta</option><option value="normal">Normal</option><option value="ultra">Súper compacta</option></select></label><label>Ampliación CSS <select id="zoom"><option value="1">100%</option><option value="2">200%</option></select></label><p>La ampliación CSS no sustituye el zoom nativo del navegador. Las listas son texto seleccionable; usa Tab para controles y Ctrl+C/Ctrl+V para copia. Ningún lector manual fue verificado.</p><div id="comparacion"><article><h2>Antes · listas locales</h2><iframe id="antes" title="Antes: Datos y Plan"></iframe></article><article><h2>Después · Ficha propuesta</h2><iframe id="despues" title="Después: Datos y Plan"></iframe></article></div><script>const plantilla=${escape(JSON.stringify(doc))};function actualizar(){for(const lado of ['antes','despues']){const config={lado,caso:document.querySelector('#caso').value,tema:document.querySelector('#tema').value,vista:document.querySelector('#vista').value,zoom:document.querySelector('#zoom').value};document.querySelector('#'+lado).srcdoc=plantilla.replace('CONFIG',JSON.stringify(config));}}document.querySelectorAll('select').forEach(e=>e.addEventListener('change',actualizar));actualizar();</script></html>`;
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out,"index.html"),html);
const files = ["scripts/fixtures/ficha-comparacion.tsx", "scripts/fixtures/ficha-comparacion.css", "scripts/fixtures/ficha-registros.ts", "app/studio/_components/ui/Ficha.tsx", "app/studio/_components/ui/Ficha.module.css", `${panels}/ShipmentDataPanel.tsx`, `${panels}/ShipmentPlanPanel.tsx`, "app/studio/studio.css", "app/studio/tokens.css", ...["nunito-sans","sora","jetbrains-mono"].map(n=>`lib/font-files/${n}-latin-wght.woff2`)];
const manifest = { baseAntes:"76e1566cd", baseDespues:"d439b0c3b", generadoDesde:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(), files:Object.fromEntries(files.map(f=>[f,createHash("sha256").update(fs.readFileSync(path.join(root,f))).digest("hex")])), htmlSha256:createHash("sha256").update(html).digest("hex"), nota:"Solo datos ficticios, sin servidor. Lector manual y zoom nativo no verificados por este generador." };
fs.writeFileSync(path.join(out,"manifiesto.json"),JSON.stringify(manifest,null,2));
console.log(JSON.stringify({out,html:path.join(out,"index.html"),bytes:Buffer.byteLength(html)}));
