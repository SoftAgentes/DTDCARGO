import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Campo, CampoError } from "./Campo";

afterEach(cleanup);

// Corte desde main: Campo entra proposed y sin consumidores. Estas pruebas
// cubren el contrato propio; las de adopción (TMS) llegan con su módulo.
describe("Campo proposed · F8", () => {
  it("asocia la etiqueta al control visible y marca obligatorio", () => {
    render(<Campo id="campo-placa" etiqueta="Placa" obligatorio>{control => <input {...control} />}</Campo>);
    const input = screen.getByRole("textbox", { name: /Placa/ });
    expect(input).toHaveAttribute("id", "campo-placa");
    expect(input).toBeRequired();
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(screen.getByText("*", { exact: false })).toHaveTextContent("*");
  });

  it("un campo opcional lo dice y no exige valor", () => {
    render(<Campo id="campo-nota" etiqueta="Nota">{control => <textarea {...control} />}</Campo>);
    const textarea = screen.getByRole("textbox", { name: /Nota/ });
    expect(textarea).not.toBeRequired();
    expect(screen.getByText("(opcional)", { exact: false })).toBeInTheDocument();
  });

  it("vincula ayuda y error al control, y solo con error lo marca inválido", () => {
    const { rerender } = render(
      <Campo id="campo-peso" etiqueta="Peso" ayuda="En kilogramos.">{control => <input {...control} />}</Campo>,
    );
    let input = screen.getByRole("textbox", { name: /Peso/ });
    expect(input).toHaveAccessibleDescription("En kilogramos.");
    expect(input).not.toHaveAttribute("aria-invalid");

    rerender(
      <Campo id="campo-peso" etiqueta="Peso" ayuda="En kilogramos." error="Escribe un número.">
        {control => <input {...control} />}
      </Campo>,
    );
    input = screen.getByRole("textbox", { name: /Peso/ });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "campo-peso-ayuda campo-peso-error");
    expect(input).toHaveAccessibleDescription("En kilogramos. Escribe un número.");
  });

  it("no inventa nombre ni valor: el consumidor los conserva", () => {
    render(<Campo id="campo-ruta" etiqueta="Ruta">{control => <input {...control} name="ruta" defaultValue="Valencia" />}</Campo>);
    const input = screen.getByRole("textbox", { name: /Ruta/ }) as HTMLInputElement;
    expect(input.name).toBe("ruta");
    expect(input.value).toBe("Valencia");
  });

  it("CampoError muestra el mensaje con su id", () => {
    render(<CampoError id="error-suelto" msg="Falta la fecha." />);
    expect(screen.getByText("Falta la fecha.")).toHaveAttribute("id", "error-suelto");
  });
});
