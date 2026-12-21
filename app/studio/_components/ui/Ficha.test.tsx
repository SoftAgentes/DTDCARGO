import { afterEach, expect, it } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import { Ficha } from "./Ficha";
afterEach(cleanup);
it("mantiene nombre, términos, texto literal y cero sin controles ni HTML interpolado", () => {
  const { container } = render(<Ficha nombre="Ficha ficticia" pares={[
    { etiqueta: "Shipping Mark", valor: " DTD-0123 ", monoespaciado: true },
    { etiqueta: "Notas", valor: "<input name=secreto>\nSegunda línea", multilinea: true },
    { etiqueta: "Cantidad", valor: "0" },
  ]} />);
  const lista = container.querySelector("dl")!;
  expect(lista).toHaveAccessibleName("Ficha ficticia");
  expect(within(lista).getAllByRole("term").map((n) => n.textContent)).toEqual(["Shipping Mark", "Notas", "Cantidad"]);
  const valores = within(lista).getAllByRole("definition");
  expect(valores.map((n) => n.textContent)).toEqual([" DTD-0123 ", "<input name=secreto>\nSegunda línea", "0"]);
  expect(valores[0]).toHaveStyle({ fontFamily: "var(--f-mono)" });
  expect(valores[1]).toHaveStyle({ whiteSpace: "pre-wrap" });
  expect(container.querySelector("input,button,textarea,select,a,[tabindex]")).toBeNull();
});
