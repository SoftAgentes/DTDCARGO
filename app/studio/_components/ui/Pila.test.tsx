import { render, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Pila } from "./Pila";
import ts from "typescript";
import fs from "node:fs";

afterEach(cleanup);
const consumidores = [
  ["app/studio/(app)/academia/_components/AcademiaClient.tsx", "4"],
  ["app/studio/(app)/academia/diplomas/_components/DiplomasClient.tsx", "3"],
] as const;

describe("Pila proposed", () => {
  it("detecta separación rígida incluso si el consumidor elude TypeScript", () => {
    expect(() => Pila({ children: null, separacion: "16px" as never })).toThrow("token");
  });
  it.each(consumidores)("%s conserva separación, elemento y orden", (ruta, separacion) => {
    const fuente = fs.readFileSync(ruta, "utf8");
    const ast = ts.createSourceFile(ruta, fuente, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const pilas: ts.JsxElement[] = [];
    function visitar(n: ts.Node) {
      if (ts.isJsxElement(n) && n.openingElement.tagName.getText(ast) === "Pila") pilas.push(n);
      ts.forEachChild(n, visitar);
    }
    visitar(ast);
    expect(pilas).toHaveLength(1);
    expect(pilas[0].openingElement.getText(ast)).toBe(`<Pila separacion="${separacion}">`);
    let clicks = 0;
    const { container } = render(<Pila separacion={separacion}><button onClick={() => clicks++}>Abrir</button><section data-print-hide>Panel</section><div id="diploma-print-area">Imprimible</div></Pila>);
    const raiz = container.firstElementChild as HTMLElement;
    expect(raiz.tagName).toBe("DIV");
    expect(raiz.children).toHaveLength(3);
    expect(raiz.style.display).toBe("flex");
    expect(raiz.style.flexDirection).toBe("column");
    expect(raiz.style.gap).toBe(`var(--s-${separacion})`);
    expect(raiz.querySelector("[data-print-hide]")).toBeTruthy();
    fireEvent.click(raiz.children[0]);
    expect(clicks).toBe(1);
  });

  it("rechaza separación rígida en el contrato de tipos (negativo)", () => {
    const programa = ts.createProgram(["app/studio/_components/ui/Pila.tsx"], { jsx: ts.JsxEmit.ReactJSX, skipLibCheck: true, strict: true, noEmit: true });
    const checker = programa.getTypeChecker();
    const archivo = programa.getSourceFile("app/studio/_components/ui/Pila.tsx")!;
    const alias = archivo.statements.find(n => ts.isTypeAliasDeclaration(n))!;
    const tipo = checker.getTypeAtLocation(alias);
    expect(checker.typeToString(tipo)).toBe("SeparacionPila");
    const valores = (tipo as ts.UnionType).types.map(t => (t as ts.StringLiteralType).value);
    expect(valores).toEqual(["1", "2", "3", "4", "5", "6", "8", "10", "12", "16"]);
    expect(valores).not.toContain("16px");
    expect(valores).not.toContain("7");
  });
});
