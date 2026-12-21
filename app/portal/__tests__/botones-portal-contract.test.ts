import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Contrato de SDD-0688 fase 10 · Portal, botones y mensajes (BTN-01 v1.3 y la
 * enmienda AVS-01 v1.1, SDD-0165 §17). Recorre todo `app/portal/**` (sin
 * pruebas) y mide tres cosas, cada una con una función pura para poder
 * correrla también contra mutantes:
 *
 *   1. Todo `<button>` declara `type` (BTN-01 §2). Un `<button` citado en un
 *      comentario no cuenta.
 *   2. Todo botón de envío que se deshabilita mientras trabaja lo anuncia con
 *      `aria-busy` (BTN-01 §5, «Loading»), y ningún botón dice «OK» ni
 *      «Aceptar» (BTN-01 §3, enmienda v1.3).
 *   3. El aviso del formulario va encima de la fila de botones del pie
 *      (AVS-01 v1.1, regla 9), en los formularios que esta fase ordenó.
 *
 * Las listas de excepciones están vacías: si algún día hace falta una, entra
 * con su motivo y solo puede bajar.
 */

const raiz = process.cwd();
const PORTAL = join(raiz, "app", "portal");

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : archivos(ruta);
    return e.name.endsWith(".tsx") && !/\.test\.tsx$/.test(e.name) ? [ruta] : [];
  });
}

const rel = (ruta: string) => relative(PORTAL, ruta).split(sep).join("/");
const FUENTES: Record<string, string> = Object.fromEntries(
  archivos(PORTAL).map((ruta) => [rel(ruta), readFileSync(ruta, "utf8")]),
);

/**
 * El código sin comentarios: un `<button` citado en un comentario no cuenta.
 * El `/*` de un bloque va al inicio de línea o después de un separador; así un
 * `accept="image/*"` no abre un comentario falso que se coma el resto.
 */
function sinComentarios(tsx: string): string {
  return tsx
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/(^|[\s;{(,])\/\*[\s\S]*?\*\//gm, "$1")
    .replace(/^\s*\/\/.*$/gm, "");
}

type Boton = { etiqueta: string; cuerpo: string; linea: number };

/** Cada `<button …>` con su etiqueta de apertura completa (respeta llaves) y su contenido. */
function botones(tsx: string): Boton[] {
  const codigo = sinComentarios(tsx);
  const out: Boton[] = [];
  for (const m of codigo.matchAll(/<button\b/g)) {
    const inicio = m.index ?? 0;
    let i = inicio + "<button".length;
    let llaves = 0;
    for (; i < codigo.length; i++) {
      const c = codigo[i];
      if (c === "{") llaves++;
      else if (c === "}") llaves--;
      else if (c === ">" && llaves === 0) break;
    }
    const cierre = codigo.indexOf("</button>", i);
    out.push({
      etiqueta: codigo.slice(inicio, i + 1),
      cuerpo: cierre < 0 ? "" : codigo.slice(i + 1, cierre),
      linea: codigo.slice(0, inicio).split("\n").length,
    });
  }
  return out;
}

const SIN_TYPE_PERMITIDOS: string[] = [];

function fallasDeType(fuentes: Record<string, string>): string[] {
  return Object.entries(fuentes).flatMap(([ruta, tsx]) =>
    botones(tsx)
      .filter((b) => !/\stype=/.test(b.etiqueta))
      .map((b) => `${ruta}:${b.linea}`)
      .filter((id) => !SIN_TYPE_PERMITIDOS.includes(id)),
  );
}

function fallasDeEspera(fuentes: Record<string, string>): string[] {
  return Object.entries(fuentes).flatMap(([ruta, tsx]) =>
    botones(tsx)
      .filter((b) => /\stype="submit"/.test(b.etiqueta) && /\sdisabled=/.test(b.etiqueta) && !/\saria-busy=/.test(b.etiqueta))
      .map((b) => `${ruta}:${b.linea} envía y se deshabilita sin aria-busy`),
  );
}

function fallasDeVocabulario(fuentes: Record<string, string>): string[] {
  return Object.entries(fuentes).flatMap(([ruta, tsx]) =>
    botones(tsx)
      .filter((b) => />\s*(OK|Ok|Aceptar)\s*</.test(`>${b.cuerpo}<`) || /"(OK|Ok|Aceptar)"/.test(b.cuerpo))
      .map((b) => `${ruta}:${b.linea} dice «OK» o «Aceptar»`),
  );
}

/**
 * Regla 9: en cada formulario, el aviso (primera cadena) aparece antes que el
 * botón principal del pie (segunda cadena). Las dos tienen que existir: si una
 * desaparece, el contrato lo dice en vez de pasar en blanco.
 */
const AVISO_ANTES_DEL_PIE: Record<string, [aviso: string, pie: string]> = {
  "(app)/facturas/[code]/reportar/PaymentReportForm.tsx": ['<PortalFieldError nivel="formulario">{state.error}', 'type="submit"'],
  "(app)/perfil/empresa/BillingIdentityForm.tsx": ['<PortalFieldError nivel="formulario">{state.error}', 'type="submit"'],
  "(app)/perfil/BillingIdentityCard.tsx": ["{state.error ?", '{pending ? "Quitando…"'],
  "(app)/perfil/DataChangeEditor.tsx": ["{cancelError ?", '{cancelPending ? "Cancelando…"'],
  "(app)/perfil/PortalAddresses.tsx": ["Referencia para tu asesor", '{pending ? "Eliminando…"'],
  "(app)/cotizaciones/CotizacionRequestForm.tsx": ['role="alert"', 'type="submit"'],
  "(app)/mensajes/PortalMessageForm.tsx": ["{state.error &&", 'type="submit"'],
  "(app)/compras/nueva/NewPurchaseForm.tsx": ["{state.error &&", 'type="submit"'],
  "(app)/academia/_components/MarkLessonButton.tsx": ['role="alert"', "<button"],
  "_components/AdvanceToCotizacionButton.tsx": ['role="alert"', 'type="submit"'],
};

function fallasDeLugar(fuentes: Record<string, string>): string[] {
  return Object.entries(AVISO_ANTES_DEL_PIE).flatMap(([ruta, [aviso, pie]]) => {
    const codigo = sinComentarios(fuentes[ruta] ?? "");
    const a = codigo.indexOf(aviso);
    const p = codigo.indexOf(pie);
    if (a < 0) return [`${ruta}: no se encontró el aviso «${aviso}»`];
    if (p < 0) return [`${ruta}: no se encontró el pie «${pie}»`];
    if (a > p) return [`${ruta}: el aviso queda debajo de los botones del pie`];
    // Encima del pie, no en la cabecera: entre el aviso y los botones no queda ningún campo.
    if (CAMPO.test(codigo.slice(a, p))) return [`${ruta}: hay campos entre el aviso y los botones del pie`];
    return [];
  });
}

const CAMPO = /<(input|select|textarea|Field|EditField)\b/;

describe("botones del Portal · SDD-0688 fase 10 (BTN-01 v1.3)", () => {
  it("recorre el Portal entero: al menos 40 archivos con botones y 120 botones", () => {
    const conBotones = Object.values(FUENTES).filter((tsx) => botones(tsx).length > 0);
    expect(conBotones.length).toBeGreaterThanOrEqual(40);
    const total = Object.values(FUENTES).reduce((n, tsx) => n + botones(tsx).length, 0);
    expect(total).toBeGreaterThanOrEqual(120);
  });

  it("todo <button> declara type", () => {
    expect(fallasDeType(FUENTES)).toEqual([]);
  });

  it("todo botón de envío que se deshabilita al trabajar lo anuncia con aria-busy", () => {
    expect(fallasDeEspera(FUENTES)).toEqual([]);
  });

  it("ningún botón dice «OK» ni «Aceptar»", () => {
    expect(fallasDeVocabulario(FUENTES)).toEqual([]);
  });

  it("el aviso del formulario va encima de la fila de botones del pie (AVS-01 v1.1, regla 9)", () => {
    expect(fallasDeLugar(FUENTES)).toEqual([]);
  });

  describe("mutantes: el contrato detecta cuando un botón vuelve atrás", () => {
    const ruta = "(app)/facturas/[code]/reportar/PaymentReportForm.tsx";

    it("M1 · un botón pierde su type", () => {
      const original = FUENTES[ruta];
      const m = original.replace('<button type="submit"', "<button");
      expect(m).not.toBe(original);
      expect(fallasDeType({ ...FUENTES, [ruta]: m })).toEqual([expect.stringMatching(/^\(app\)\/facturas\/\[code\]\/reportar\/PaymentReportForm\.tsx:\d+$/)]);
    });

    it("M2 · un <button> citado en un comentario no cuenta como botón", () => {
      const tsx = 'export const X = () => (<div>{/* <button onClick={f}>Viejo</button> */}<button type="button">Nuevo</button></div>);';
      expect(botones(tsx)).toHaveLength(1);
      expect(fallasDeType({ "x.tsx": tsx })).toEqual([]);
    });

    it("M2b · un accept=\"image/*\" no esconde los botones que vienen después", () => {
      const tsx = 'export const X = () => (<div><input type="file" accept="image/*" /><button>Subir foto</button>{/* fin */}</div>);';
      expect(botones(tsx)).toHaveLength(1);
      expect(fallasDeType({ "x.tsx": tsx })).toEqual(["x.tsx:1"]);
    });

    it("M3 · un botón con props propagadas y sin type se cuenta como falla", () => {
      const tsx = "export const X = (p: object) => <button {...p}>Guardar cambios</button>;";
      expect(fallasDeType({ "x.tsx": tsx })).toEqual(["x.tsx:1"]);
    });

    it("M4 · un envío deshabilitado pierde su aria-busy", () => {
      const original = FUENTES[ruta];
      const m = original.replace("disabled={pending} aria-busy={pending}", "disabled={pending}");
      expect(m).not.toBe(original);
      expect(fallasDeEspera({ [ruta]: m })).toHaveLength(1);
    });

    it("M5 · un botón vuelve a decir «Aceptar»", () => {
      const tsx = 'export const X = () => <button type="button">Aceptar</button>;';
      expect(fallasDeVocabulario({ "x.tsx": tsx })).toEqual(["x.tsx:1 dice «OK» o «Aceptar»"]);
      const condicional = 'export const X = ({ a }: { a: boolean }) => <button type="button">{a ? "OK" : "Cerrar"}</button>;';
      expect(fallasDeVocabulario({ "x.tsx": condicional })).toHaveLength(1);
    });

    it("M6 · el aviso del formulario vuelve a la cabecera", () => {
      const r = "(app)/perfil/empresa/BillingIdentityForm.tsx";
      const original = FUENTES[r];
      const aviso = '{state.error ? <PortalFieldError nivel="formulario">{state.error}</PortalFieldError> : null}';
      expect(original).toContain(aviso);
      const m = original
        .replace(aviso, "")
        .replace('<input type="hidden" name="mode" value={mode} />', `<input type="hidden" name="mode" value={mode} />\n      ${aviso}`);
      expect(m).not.toBe(original);
      expect(fallasDeLugar({ ...FUENTES, [r]: m })).toEqual([`${r}: hay campos entre el aviso y los botones del pie`]);
    });

    it("M6b · el aviso baja debajo de los botones", () => {
      const r = "_components/AdvanceToCotizacionButton.tsx";
      const original = FUENTES[r];
      const inicio = original.indexOf("{state.error ? (");
      const fin = original.indexOf(") : null}", inicio) + ") : null}".length;
      const aviso = original.slice(inicio, fin);
      const m = original.replace(aviso, "").replace("</form>", `${aviso}\n    </form>`);
      expect(m).not.toBe(original);
      expect(fallasDeLugar({ ...FUENTES, [r]: m })).toEqual([`${r}: el aviso queda debajo de los botones del pie`]);
    });

    it("M7 · si el aviso desaparece, el contrato lo dice", () => {
      const r = "(app)/cotizaciones/CotizacionRequestForm.tsx";
      const m = FUENTES[r].replace('role="alert"', "");
      expect(fallasDeLugar({ ...FUENTES, [r]: m })).toEqual([`${r}: no se encontró el aviso «role="alert"»`]);
    });
  });
});
