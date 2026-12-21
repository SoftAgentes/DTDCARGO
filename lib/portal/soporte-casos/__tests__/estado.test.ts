/**
 * SDD-0719 §4.7 · El estado que ve el cliente, derivado de lo que devuelve `portal_casos_listar`.
 */
import { describe, expect, it } from "vitest";
import { derivarEstado, ordenarCasos, pasoDeAvance, reapertura, tonoDelEstado, type DatosDelCaso } from "../estado";

const caso = (cambios: Partial<DatosDelCaso>): DatosDelCaso => ({
  hiloEstado: "abierto",
  ultimoMensajeDir: "in",
  equipoRespondio: false,
  estadoReclamo: "reportado",
  ...cambios,
});

describe("derivarEstado · la tabla de la spec", () => {
  it("Recibido: hilo abierto y el equipo todavía no ha respondido", () => {
    expect(derivarEstado(caso({}))).toBe("recibido");
  });

  it("Recibido aunque exista el acuse: la base ya lo salta y equipo_respondio sigue en falso", () => {
    expect(derivarEstado(caso({ ultimoMensajeDir: "in", equipoRespondio: false }))).toBe("recibido");
  });

  it("Te respondimos: el último mensaje es del equipo y el caso sigue abierto", () => {
    expect(derivarEstado(caso({ ultimoMensajeDir: "out", equipoRespondio: true }))).toBe("te_respondimos");
  });

  it("En revisión: el último mensaje es del cliente después de una respuesta", () => {
    expect(derivarEstado(caso({ ultimoMensajeDir: "in", equipoRespondio: true }))).toBe("en_revision");
  });

  it("En revisión: Chatwoot lo tiene en pendiente, haya respondido el equipo o no", () => {
    expect(derivarEstado(caso({ hiloEstado: "pendiente" }))).toBe("en_revision");
    expect(derivarEstado(caso({ hiloEstado: "pendiente", ultimoMensajeDir: "out", equipoRespondio: true }))).toBe(
      "en_revision",
    );
  });

  it("Cerrado: hilo resuelto, sin importar quién escribió de último", () => {
    expect(derivarEstado(caso({ hiloEstado: "resuelto" }))).toBe("cerrado");
    expect(derivarEstado(caso({ hiloEstado: "resuelto", ultimoMensajeDir: "out", equipoRespondio: true }))).toBe("cerrado");
  });

  it("un estado de hilo que no se conoce no se presenta como cerrado ni como recibido", () => {
    expect(derivarEstado(caso({ hiloEstado: "otro" }))).toBe("en_revision");
  });

  it("un reclamo anterior a los casos (sin hilo) toma su estado del reclamo", () => {
    expect(derivarEstado(caso({ hiloEstado: null, estadoReclamo: "reportado" }))).toBe("recibido");
    expect(derivarEstado(caso({ hiloEstado: null, estadoReclamo: "evaluacion" }))).toBe("en_revision");
    expect(derivarEstado(caso({ hiloEstado: null, estadoReclamo: "aprobado" }))).toBe("en_revision");
    for (const terminado of ["pagado", "resuelto", "rechazado"]) {
      expect(derivarEstado(caso({ hiloEstado: null, estadoReclamo: terminado }))).toBe("cerrado");
    }
  });

  it("el estado económico del reclamo no mueve el estado de un caso con hilo", () => {
    expect(derivarEstado(caso({ estadoReclamo: "pagado" }))).toBe("recibido");
  });
});

describe("línea de avance y tono", () => {
  it("Recibido → En revisión → Cerrado; «Te respondimos» es del paso 2", () => {
    expect(pasoDeAvance("recibido")).toBe(1);
    expect(pasoDeAvance("en_revision")).toBe(2);
    expect(pasoDeAvance("te_respondimos")).toBe(2);
    expect(pasoDeAvance("cerrado")).toBe(3);
  });

  it("cada estado tiene un tono del sistema", () => {
    expect(tonoDelEstado("recibido")).toBe("neutral");
    expect(tonoDelEstado("en_revision")).toBe("neutral");
    expect(tonoDelEstado("te_respondimos")).toBe("info");
    expect(tonoDelEstado("cerrado")).toBe("success");
  });
});

describe("reapertura · la regla de los 7 días que se le muestra al cliente", () => {
  const cierre = "2026-12-01T12:00:00.000Z";
  const dias = (n: number, segundos = 0) => new Date(Date.parse(cierre) + n * 86_400_000 + segundos * 1000);

  it("un caso que no está cerrado se responde normal", () => {
    expect(reapertura("te_respondimos", cierre, dias(30))).toEqual({ tipo: "abierto" });
  });

  it("al día 6 responder lo reabre, y dice hasta cuándo", () => {
    expect(reapertura("cerrado", cierre, dias(6))).toEqual({ tipo: "reabre", hasta: "2026-12-08T12:00:00.000Z" });
  });

  it("a los 7 días justos todavía entra, como en la base", () => {
    expect(reapertura("cerrado", cierre, dias(7)).tipo).toBe("reabre");
  });

  it("a los 7 días y 1 segundo, y al día 8, queda fuera de plazo", () => {
    expect(reapertura("cerrado", cierre, dias(7, 1))).toEqual({ tipo: "fuera_de_plazo" });
    expect(reapertura("cerrado", cierre, dias(8))).toEqual({ tipo: "fuera_de_plazo" });
  });

  it("un cerrado sin fecha de cierre se reabre: no hay fecha que pruebe que el plazo venció", () => {
    expect(reapertura("cerrado", null, dias(400))).toEqual({ tipo: "reabre", hasta: null });
    expect(reapertura("cerrado", "no es una fecha", dias(1))).toEqual({ tipo: "reabre", hasta: null });
  });
});

describe("ordenarCasos", () => {
  it("los abiertos primero y, en cada grupo, el movimiento más reciente arriba", () => {
    const orden = ordenarCasos([
      { id: "cerrado-reciente", estado: "cerrado" as const, ultimoMovimiento: "2026-12-01T10:00:00+00:00" },
      { id: "abierto-viejo", estado: "recibido" as const, ultimoMovimiento: "2026-11-01T10:00:00+00:00" },
      { id: "abierto-nuevo", estado: "te_respondimos" as const, ultimoMovimiento: "2026-11-20T10:00:00.5+00:00" },
      { id: "cerrado-viejo", estado: "cerrado" as const, ultimoMovimiento: "2026-10-01T10:00:00+00:00" },
    ]).map((c) => c.id);
    expect(orden).toEqual(["abierto-nuevo", "abierto-viejo", "cerrado-reciente", "cerrado-viejo"]);
  });
});
