import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import cp from "node:child_process";
import { createHash } from "node:crypto";
const out = path.join(process.env.LOCALAPPDATA, "DTD-rebrand-evidencia/0686-noticias", process.env.QA_VERSION || "despues");
fs.mkdirSync(out, { recursive: true });
const root = process.cwd(), load = createRequire(path.join(root, "package.json"));
load("tsx/cjs");
load.extensions[".css"] = () => { };
const React = load("react"), { renderToStaticMarkup } = load("react-dom/server"), { Step3Article } = load(process.env.QA_COMPONENT || "./app/studio/(app)/marketing/noticias-web/_components/Step3Article.tsx"), { JSDOM } = load("jsdom"), { chromium } = load("@playwright/test");
const { compile } = createRequire(load.resolve("@tailwindcss/postcss"))("@tailwindcss/node");
const sha = cp.execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const css = file => fs.readFileSync(path.join(root, file), "utf8");
function L(rgb) { const nums = rgb.match(/[0-9.]+/g).slice(0, 3).map(Number).map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4); return nums[0] * .2126 + nums[1] * .7152 + nums[2] * .0722; }
(async () => {
    const results = [];
    for (const fixture of (process.env.QA_FIXTURES ? process.env.QA_FIXTURES.split(",") : ["corto", "listo", "verificar", "cargando", "vacio", "publicado", "error"])) {
        let body = renderToStaticMarkup(React.createElement(Step3Article, { selectedHeadline: "Una guía de ejemplo", markdown: fixture === "vacio" ? "" : fixture === "corto" ? "## Seccion\n\nEjemplo ficticio." : "## Seccion\n\n" + "Ejemplo ficticio para revisar. Otra frase editorial suficientemente larga. ".repeat(65) + (fixture === "verificar" ? " [VERIFICAR: fuente pendiente]" : ""), focusKeyword: "ejemplo", painPoints: ["ejemplo ficticio", "aduanas pendientes"], publishedSlug: fixture === "publicado" ? "ejemplo-ficticio" : null, onRegenerate() { }, onPublish() { }, loading: fixture === "cargando", error: fixture === "error" ? "Error ficticio al preparar el art?culo" : null }));
        if (fixture === "preview") {
            const editorPath = fs.globSync("app/studio/(app)/marketing/noticias-web/**/EditarNoticiaForm.tsx")[0];
            assert.ok(editorPath, "fuente EditarNoticiaForm");
            const editorSource = css(editorPath);
            const styleMatch = editorSource.match(/<article\s+aria-label="Vista previa"\s+style=\{\{([\s\S]*?)\}\}/);
            assert.ok(styleMatch, "wrapper real de Vista previa");
            const previewStyle = Function("return ({" + styleMatch[1] + "})")();
            const { MarkdownLite } = load("./app/studio/(app)/marketing/noticias-web/_components/MarkdownLite.tsx");
            body = renderToStaticMarkup(React.createElement("article", { "aria-label": "Vista previa", style: previewStyle }, React.createElement(MarkdownLite, { source: "## Ejemplo\n\n[VERIFICAR: fuente pendiente]" })));
        }
        const dom = new JSDOM(body);
        const classes = [...new Set([...dom.window.document.querySelectorAll("[class]")].flatMap(e => [...e.classList]))];
        const style = (await compile(css("app/globals.css"), { base: root, onDependency() { } })).build([...classes, ...[...css("app/globals.css").matchAll(/--color-([a-z0-9-]+):/g)].map(m => "text-" + m[1])]) + css("app/studio/studio.css").replace('@import "./tokens.css";', css("app/studio/tokens.css")) + css("app/studio/(app)/marketing/noticias-web/_components/Step3Article.css");
        const b = await chromium.launch({ channel: "chromium" });
        try {
            for (const theme of ["light", "dark"]) {
                for (const width of [1200, 390]) {
                    const page = await b.newPage({ viewport: { width, height: 870 } });
                    const file = path.join(out, fixture + "-" + theme + "-" + width + ".html");
                    fs.writeFileSync(file, '<!doctype html><html lang="es" data-theme="' + theme + '"><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1"><style>' + style + '</style><body class="studio-sys"><main data-theme="light" style="background:var(--color-paper);color:var(--color-ink);border-radius:16px;padding:32px 28px 48px;max-width:1480px">' + body + '</main></body></html>');
                    await page.goto(pathToFileURL(file).href);
                    const metrics = await page.evaluate(() => {
                        function read(e) { let parent = e, layers = []; while (parent) {
                            const n = getComputedStyle(parent).backgroundColor.match(/[0-9.]+/g)?.map(Number);
                            if (n) {
                                layers.push(n);
                                if (n.length === 3 || n[3] === 1)
                                    break;
                            }
                            parent = parent.parentElement;
                        } let mix = [255, 255, 255]; for (const n of layers.reverse()) {
                            const a = n[3] ?? 1;
                            mix = mix.map((v, i) => n[i] * a + v * (1 - a));
                        } const bg = "rgb(" + mix.join(",") + ")"; return { label: e.textContent.trim().slice(0, 60), color: getComputedStyle(e).color, bg: bg || "rgb(255,255,255)", disabled: !!e.closest(":disabled"), font: getComputedStyle(e).fontSize }; }
                        const labels = [...document.querySelectorAll("main *")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.checkVisibility() && e.getBoundingClientRect().width > 1);
                        return { publish: [...document.querySelectorAll("button")].filter(e => e.textContent.includes("Publicar")).map(e => ({ disabled: e.disabled })), width: innerWidth, scroll: document.documentElement.scrollWidth, labels: labels.map(read) };
                    });
                    for (const label of metrics.labels) {
                        let a = L(label.color), b = L(label.bg);
                        label.ratio = Number(((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2));
                    }
                    const controls = [];
                    for (const control of await page.locator("button:not(:disabled),a").all()) {
                        await page.mouse.move(0, 0);
                        await page.waitForTimeout(200);
                        const rest = await control.evaluate(e => ({ color: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor }));
                        await control.hover();
                        await page.waitForTimeout(200);
                        const hover = await control.evaluate(e => ({ color: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor }));
                        await control.focus();
                        let tabFocus = null;
                        if (await control.evaluate(e => e.tagName === "A")) {
                            await page.locator("button:not(:disabled)").first().focus();
                            await page.keyboard.press("Tab");
                            tabFocus = await control.evaluate(e => document.activeElement === e && e.matches(":focus-visible"));
                        }
                        const expectedHover = await control.evaluate(e => { const probe = document.createElement("span"); probe.style.background = "var(--color-accion-hover)"; e.append(probe); const bg = getComputedStyle(probe).backgroundColor; probe.remove(); return bg; });
                        controls.push({rest, expectedHover, tabFocus, ...await control.evaluate((e, hover) => ({ label: e.textContent.trim(), hover, outline: getComputedStyle(e).outlineColor, width: getComputedStyle(e).outlineWidth }), hover)});
                    }
                    results.push({ fixture, theme, ...metrics, controls });
                    await page.screenshot({ path: path.join(out, fixture + "-" + theme + "-" + width + ".png"), fullPage: true });
                    await page.close();
                }
            }
        }
        finally {
            await b.close();
        }
    }
    fs.writeFileSync(path.join(out, "resultados.json"), JSON.stringify({ sha, version: process.env.QA_VERSION || "despues", componentHash: createHash("sha256").update(css("app/studio/(app)/marketing/noticias-web/_components/Step3Article.tsx")).digest("hex"), diff: cp.execFileSync("git", ["diff", "--stat"], { encoding: "utf8" }), componente: "Step3Article", metodo: "SSR real con CSS compilado y tokens inline conservados; fondos alfa compuestos, texto directo de controles. Sin hidratacion ni acciones; disabled exento de AA.", results }, null, 2));
    for (const r of results)
        console.log(r.theme, r.width, r.scroll, r.labels.length, r.labels.filter(l => l.ratio < 4.5 && !l.disabled).map(x => [x.label, x.ratio]).slice(0, 9));
    if (process.env.QA_VERSION !== "antes-v2") {
        for (const r of results) {
            const ratio = (a, b) => (Math.max(L(a), L(b)) + .05) / (Math.min(L(a), L(b)) + .05);
            for (const control of r.controls) {
                if (control.label.startsWith("Publicado")) {
                    assert.ok(ratio(control.rest.color, control.rest.bg) >= 4.5, "Publicado contraste en reposo");
                    assert.notEqual(control.hover.bg, control.rest.bg, "Publicado hover distinto de reposo");
                    assert.equal(control.hover.bg, control.expectedHover, "Publicado usa token hover");
                    assert.ok(control.tabFocus, "Publicado enfocado por Tab");
                }
                assert.ok(ratio(control.hover.color, control.hover.bg) >= 4.5, "hover " + control.label);
                assert.ok(ratio(control.outline, "rgb(251,250,247)") >= 3, "contraste foco " + control.label);
            }
            assert.equal(r.scroll, r.width, "desbordamiento " + r.fixture);
            assert.ok(r.labels.filter(l => !l.disabled).every(l => l.ratio >= 4.5), "contraste " + r.fixture + " " + r.theme);
            assert.ok(r.controls.every(c => parseFloat(c.width) >= 2), "foco " + r.fixture);
            if (r.fixture === "verificar" || r.fixture === "corto" || r.fixture === "vacio" || r.fixture === "cargando")
                assert.ok(r.publish.length === 1 && r.publish[0].disabled, "gate bloqueado " + r.fixture);
            if (r.fixture === "listo")
                assert.ok(r.publish.length === 1 && !r.publish[0].disabled, "gate listo");
            if (r.fixture === "publicado")
                assert.equal(r.publish.length, 0, "publicado sin botón Publicar");
            if (r.fixture === "preview")
                assert.equal(r.labels.filter(l => l.label.includes("[VERIFICAR:")).length, 1, "marcador presente en vista previa");
        }
    }
})().catch(e => { console.error(e.stack); process.exitCode = 1; });
