import * as React from "react";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import Link from "next/link";
import ts from "typescript";
import { ErrorBoundaryHandler } from "next/dist/client/components/error-boundary";
import StudioModuleError from "@/app/studio/(app)/error";
import cases from "@/scripts/qa/ocho-enlaces-casos.json";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const base = "dc2bacf5724fe75bffaa3732eb7d085a61d06f36";
function sourceElement(text: string, file: string, href: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: ts.JsxElement[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxElement(node) && node.openingElement.attributes.properties.some(p => ts.isJsxAttribute(p) && p.name.getText(source) === "href" && p.initializer && ts.isStringLiteral(p.initializer) && p.initializer.text === href)) found.push(node);
    ts.forEachChild(node, visit);
  }
  visit(source); expect(found).toHaveLength(1);
  const jsx = found[0].getText(source);
  const compiled = ts.transpileModule(`const elemento = (${jsx});`, { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } }).outputText;
  // Fragmento literal auditado de la fuente real, sin montar consultas ni acciones servidor.
  const element = new Function("React", "Link", `${compiled}; return elemento;`)(React, Link) as React.ReactElement;
  return { element, tag: found[0].openingElement.tagName.getText(source), jsx };
}
function attributes(element: Element) {
  return { attrs: Object.fromEntries([...element.attributes].map(a => [a.name, a.value]).sort()), text: element.textContent?.replace(/\s+/g, " ").trim() };
}

it.each(cases)("SSR conserva destino, texto y presentación de $file", item => {
  const before = sourceElement(execFileSync("git", ["show", `${base}:${item.file}`], { encoding: "utf8" }), item.file, item.href);
  const after = sourceElement(readFileSync(item.file, "utf8"), item.file, item.href);
  const oldDoc = new DOMParser().parseFromString(renderToStaticMarkup(before.element), "text/html");
  const newDoc = new DOMParser().parseFromString(renderToStaticMarkup(after.element), "text/html");
  expect(attributes(newDoc.querySelector("a")!)).toEqual(attributes(oldDoc.querySelector("a")!));
  expect(after.tag).toBe(item.mode === "document" ? "a" : "Link");
  if (item.mode === "link") expect(after.jsx).toContain("prefetch={false}");
});

it.each(cases)("Tab y Enter conservan control operable en fallback sin router de $file", async item => {
  // Contexto sin router: acredita enlace SSR/fallback, no transición Next autenticada.
  const { element } = sourceElement(readFileSync(item.file, "utf8"), item.file, item.href);
  render(<>{element}<button type="button">Siguiente</button></>);
  const user = userEvent.setup(); const link = screen.getByRole("link", { name: item.name });
  await user.tab(); expect(link).toHaveFocus(); expect(link).toHaveAttribute("href", item.href);
  const observed: boolean[] = [];
  const listener = (event: MouseEvent) => { observed.push(event.defaultPrevented); event.preventDefault(); };
  link.addEventListener("click", listener);
  await user.keyboard("{Enter}");
  link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
  expect(observed).toEqual([false, false]); expect(link).toHaveFocus();
  link.removeEventListener("click", listener);
  await user.tab(); expect(screen.getByRole("button", { name: "Siguiente" })).toHaveFocus();
});

it("Next conserva el error al mismo pathname y lo limpia al cambiarlo: salida nativa necesaria", () => {
  const error = { thrownValue: Error("Fallo ficticio") };
  const state = { error, previousPathname: "/studio/dashboard" };
  const errorComponent = () => null;
  expect(ErrorBoundaryHandler.getDerivedStateFromProps({ pathname: "/studio/dashboard", errorComponent }, state)?.error).toBe(error);
  expect(ErrorBoundaryHandler.getDerivedStateFromProps({ pathname: "/studio/otra", errorComponent }, state)?.error).toBeNull();
});

it("boundary real conserva reset y salida nativa sin interceptar incluso al dashboard fallido", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const reset = vi.fn(); render(<StudioModuleError error={Error("Fallo ficticio")} reset={reset} />);
  const user = userEvent.setup(); await user.click(screen.getByRole("button", { name: "Reintentar" })); expect(reset).toHaveBeenCalledTimes(1);
  const link = screen.getByRole("link", { name: "Ir al dashboard" });
  let prevented: boolean | undefined;
  link.addEventListener("click", e => { prevented = e.defaultPrevented; e.preventDefault(); });
  link.focus(); await user.keyboard("{Enter}");
  expect(prevented).toBe(false); expect(link).toHaveAttribute("href", "/studio/dashboard"); expect(reset).toHaveBeenCalledTimes(1);
});

it("descarga JSON y autorización de evidencia permanecen separadas del enlace a Legal", () => {
  const file = "app/studio/(app)/legal/evidencia/[code]/page.tsx";
  const before = execFileSync("git", ["show", `${base}:${file}`], { encoding: "utf8" });
  const after = readFileSync(file, "utf8");
  const fragment = (source: string) => source.match(/<a\s[^>]*href=\{`\/api\/studio\/legal\/evidence\/[\s\S]*?<\/a>/)?.[0];
  expect(fragment(before)).toBeTruthy(); expect(fragment(after)).toBe(fragment(before));
  expect(after).toContain('await requireModuleView("legal")');
  expect(after).toContain('link.role !== "admin"');
});
