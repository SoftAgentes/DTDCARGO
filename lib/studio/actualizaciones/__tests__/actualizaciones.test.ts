import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARCHIVOS_ACTUALIZACIONES,
  leerActualizaciones,
} from "../registro";
import {
  agruparActualizaciones,
  numeroDePr,
  numeroDeVersion,
} from "../agrupar";
import { formatearFechaDia } from "../formato";
import {
  cargarActualizacionesDe,
  esFechaISOValida,
  parsearDiaActualizaciones,
} from "../parse";
import type { DiaActualizaciones } from "../types";

const PR_URL = "https://github.com/SoftAgentes/DTDCARGO/pull/999";

function diaValido(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    fecha: "2026-12-22",
    versiones: [
      {
        version: "2026.12.22.1",
        fecha: "2026-12-22",
        cambios: [
          {
            titulo: "  Últimas actualizaciones en tu perfil  ",
            descripcion: "  Ves los cambios agrupados por día y por tipo.  ",
            tipo: "nueva-funcionalidad",
            modulo: "  Mi perfil  ",
            enlace: "/studio/dashboard",
            pr: PR_URL,
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe("parseo del archivo diario de actualizaciones", () => {
  it("acepta un archivo válido y normaliza textos, enlace y PR", () => {
    const { dia, errores } = parsearDiaActualizaciones(
      diaValido(),
      "2026-12-22.json",
    );
    expect(errores).toEqual([]);
    expect(dia).toEqual({
      fecha: "2026-12-22",
      versiones: [
        {
          version: "2026.12.22.1",
          fecha: "2026-12-22",
          cambios: [
            {
              titulo: "Últimas actualizaciones en tu perfil",
              descripcion: "Ves los cambios agrupados por día y por tipo.",
              tipo: "nueva-funcionalidad",
              modulo: "Mi perfil",
              enlace: "/studio/dashboard",
              pr: PR_URL,
            },
          ],
        },
      ],
    });
  });

  it("acepta enlace y PR nulos u omitidos", () => {
    const base = diaValido();
    const versiones = base.versiones as Array<Record<string, unknown>>;
    const cambios = versiones[0].cambios as Array<Record<string, unknown>>;
    delete cambios[0].enlace;
    delete cambios[0].pr;
    const { dia, errores } = parsearDiaActualizaciones(base, "2026-12-22.json");
    expect(errores).toEqual([]);
    expect(dia?.versiones[0].cambios[0].enlace).toBeNull();
    expect(dia?.versiones[0].cambios[0].pr).toBeNull();
  });

  it("rechaza fechas imposibles y archivos que no son objeto", () => {
    expect(esFechaISOValida("2026-02-30")).toBe(false);
    expect(esFechaISOValida("2026-12-22")).toBe(true);
    expect(parsearDiaActualizaciones([], "x.json").dia).toBeNull();
    expect(
      parsearDiaActualizaciones(diaValido({ fecha: "2026-02-30" }), "x.json")
        .errores[0],
    ).toContain("fecha");
  });

  it("rechaza que el nombre del archivo no coincida con la fecha", () => {
    const { dia, errores } = parsearDiaActualizaciones(
      diaValido(),
      "2026-12-21.json",
    );
    expect(dia).toBeNull();
    expect(errores.join(" ")).toContain("2026-12-21");
  });

  it("exige que el nombre del archivo sea exactamente AAAA-MM-DD.json", () => {
    for (const archivo of [
      "actualizaciones.json",
      "2026-12-22-copia.json",
      "2026-12-22.md",
      "22-12-2026.json",
      "2026-12-22.JSON",
      "docs/2026-12-22.json",
      "2026-12-22.json.bak",
    ]) {
      const res = parsearDiaActualizaciones(diaValido(), archivo);
      expect(res.dia, archivo).toBeNull();
      expect(res.errores.join(" "), archivo).toContain(
        "exactamente el formato AAAA-MM-DD.json",
      );
    }
  });

  it("rechaza versión mal formada, de otro día o repetida", () => {
    const conVersion = (version: string) => {
      const base = diaValido();
      const versiones = base.versiones as Array<Record<string, unknown>>;
      versiones[0].version = version;
      return base;
    };
    expect(
      parsearDiaActualizaciones(conVersion("2026.12.22"), "2026-12-22.json")
        .errores.join(" "),
    ).toContain("formato de la fecha");
    expect(
      parsearDiaActualizaciones(conVersion("2026.12.21.1"), "2026-12-22.json")
        .errores.join(" "),
    ).toContain("formato de la fecha");
    expect(
      parsearDiaActualizaciones(conVersion("2026.12.22.0"), "2026-12-22.json")
        .errores.join(" "),
    ).toContain("formato de la fecha");

    const repetida = diaValido();
    const versiones = repetida.versiones as Array<Record<string, unknown>>;
    versiones.push({ ...versiones[0] });
    const res = parsearDiaActualizaciones(repetida, "2026-12-22.json");
    expect(res.dia).toBeNull();
    expect(res.errores.join(" ")).toContain("repite 2026.12.22.1");
  });

  it("rechaza versión sin cambios y versión con fecha distinta al día", () => {
    const sinCambios = diaValido();
    (sinCambios.versiones as Array<Record<string, unknown>>)[0].cambios = [];
    expect(
      parsearDiaActualizaciones(sinCambios, "2026-12-22.json").errores.join(" "),
    ).toContain("al menos un cambio");

    const otraFecha = diaValido();
    (otraFecha.versiones as Array<Record<string, unknown>>)[0].fecha = "2026-12-21";
    expect(
      parsearDiaActualizaciones(otraFecha, "2026-12-22.json").errores.join(" "),
    ).toContain("igual a la fecha del día");
  });

  it("rechaza tipo, título, descripción o módulo inválidos", () => {
    const conCambio = (parche: Record<string, unknown>) => {
      const base = diaValido();
      const versiones = base.versiones as Array<Record<string, unknown>>;
      const cambios = versiones[0].cambios as Array<Record<string, unknown>>;
      Object.assign(cambios[0], parche);
      return parsearDiaActualizaciones(base, "2026-12-22.json").errores.join(" ");
    };
    expect(conCambio({ tipo: "otro" })).toContain("tipo debe ser uno de");
    expect(conCambio({ titulo: "   " })).toContain("titulo es obligatorio");
    expect(conCambio({ descripcion: "" })).toContain("descripcion es obligatoria");
    expect(conCambio({ modulo: "" })).toContain("modulo es obligatorio");
  });

  it("solo acepta enlaces internos y URLs de PR del repo", () => {
    const conCambio = (parche: Record<string, unknown>) => {
      const base = diaValido();
      const versiones = base.versiones as Array<Record<string, unknown>>;
      const cambios = versiones[0].cambios as Array<Record<string, unknown>>;
      Object.assign(cambios[0], parche);
      return parsearDiaActualizaciones(base, "2026-12-22.json").errores.join(" ");
    };
    expect(conCambio({ enlace: "https://ejemplo.test/studio" })).toContain("ruta interna");
    expect(conCambio({ enlace: "//ejemplo.test/studio" })).toContain("ruta interna");
    expect(conCambio({ enlace: "/studio/clientes?filtro=1" })).toBe("");
    expect(conCambio({ pr: "https://github.com/otro/repo/pull/1" })).toContain("URL de PR");
    expect(conCambio({ pr: "https://github.com/SoftAgentes/DTDCARGO/pull/abc" })).toContain(
      "URL de PR",
    );
  });

  it("normaliza las barras invertidas y rechaza doble barra al inicio", () => {
    const parsearEnlace = (enlace: string) => {
      const base = diaValido();
      const versiones = base.versiones as Array<Record<string, unknown>>;
      const cambios = versiones[0].cambios as Array<Record<string, unknown>>;
      cambios[0].enlace = enlace;
      return parsearDiaActualizaciones(base, "2026-12-22.json");
    };

    for (const enlace of [
      String.raw`/\host`,
      String.raw`\/host`,
      String.raw`\\host`,
      "//host",
      String.raw`/\host/ruta`,
    ]) {
      const res = parsearEnlace(enlace);
      expect(res.dia, enlace).toBeNull();
      expect(res.errores.join(" "), enlace).toContain("ruta interna");
    }

    const normalizado = parsearEnlace(String.raw`/studio\clientes?filtro=1`);
    expect(normalizado.errores).toEqual([]);
    expect(normalizado.dia?.versiones[0].cambios[0].enlace).toBe(
      "/studio/clientes?filtro=1",
    );
  });

  it("descarta archivos inválidos y fechas repetidas sin perder los válidos", () => {
    const otroDia = {
      fecha: "2026-12-21",
      versiones: [
        {
          version: "2026.12.21.1",
          fecha: "2026-12-21",
          cambios: [
            {
              titulo: "Un cambio",
              descripcion: "Descripción",
              tipo: "correccion",
              modulo: "Dashboard",
              enlace: null,
              pr: null,
            },
          ],
        },
      ],
    };
    const res = cargarActualizacionesDe([
      { archivo: "2026-12-22.json", datos: diaValido() },
      { archivo: "2026-12-21.json", datos: otroDia },
      { archivo: "roto.json", datos: { fecha: "nope" } },
      { archivo: "2026-12-22.json", datos: diaValido() },
    ]);
    expect(res.dias.map((d) => d.fecha)).toEqual(["2026-12-22", "2026-12-21"]);
    expect(res.errores.length).toBeGreaterThanOrEqual(2);
    expect(res.errores.join(" ")).toContain("roto.json");
    expect(res.errores.join(" ")).toContain("fecha 2026-12-22");
  });
});

describe("agrupación por día y por tipo", () => {
  const dias: DiaActualizaciones[] = [
    {
      fecha: "2026-12-20",
      versiones: [
        {
          version: "2026.12.20.1",
          fecha: "2026-12-20",
          cambios: [
            {
              titulo: "Arreglo viejo",
              descripcion: "Corrige algo.",
              tipo: "correccion",
              modulo: "Clientes",
              enlace: null,
              pr: null,
            },
          ],
        },
      ],
    },
    {
      fecha: "2026-12-22",
      versiones: [
        {
          version: "2026.12.22.1",
          fecha: "2026-12-22",
          cambios: [
            {
              titulo: "Primero del día",
              descripcion: "Nueva pantalla.",
              tipo: "mejora",
              modulo: "Dashboard",
              enlace: "/studio/dashboard",
              pr: null,
            },
          ],
        },
        {
          version: "2026.12.22.2",
          fecha: "2026-12-22",
          cambios: [
            {
              titulo: "Segundo del día",
              descripcion: "Corrige un cálculo.",
              tipo: "correccion",
              modulo: "Reportes",
              enlace: null,
              pr: null,
            },
            {
              titulo: "Nueva vista",
              descripcion: "Se agrega una vista.",
              tipo: "nueva-funcionalidad",
              modulo: "Mi perfil",
              enlace: null,
              pr: null,
            },
          ],
        },
      ],
    },
  ];

  it("ordena días de más reciente a más antiguo y versiones de mayor a menor", () => {
    const grupos = agruparActualizaciones(dias);
    expect(grupos.map((d) => d.fecha)).toEqual(["2026-12-22", "2026-12-20"]);
    expect(grupos[0].versiones).toEqual(["2026.12.22.2", "2026.12.22.1"]);
  });

  it("agrupa por tipo en orden fijo, omite tipos vacíos y conserva la versión", () => {
    const [hoy] = agruparActualizaciones(dias);
    expect(hoy.grupos.map((g) => g.tipo)).toEqual([
      "nueva-funcionalidad",
      "mejora",
      "correccion",
    ]);
    expect(hoy.grupos.map((g) => g.etiqueta)).toEqual([
      "Nueva funcionalidad",
      "Mejora",
      "Corrección",
    ]);
    expect(hoy.grupos[0].cambios[0]).toMatchObject({
      titulo: "Nueva vista",
      version: "2026.12.22.2",
    });
    expect(hoy.grupos[1].cambios[0]).toMatchObject({
      titulo: "Primero del día",
      version: "2026.12.22.1",
    });
    expect(hoy.grupos[2].cambios[0]).toMatchObject({
      titulo: "Segundo del día",
      version: "2026.12.22.2",
    });
  });

  it("extrae número de versión y de PR", () => {
    expect(numeroDeVersion("2026.12.22.10")).toBe(10);
    expect(numeroDePr("https://github.com/SoftAgentes/DTDCARGO/pull/928")).toBe("928");
    expect(numeroDePr(null)).toBeNull();
    expect(numeroDePr("https://github.com/SoftAgentes/DTDCARGO/pull/abc")).toBeNull();
  });

  it("formatea el día en español sin corrimiento de zona horaria", () => {
    const texto = formatearFechaDia("2026-12-22");
    expect(texto.startsWith("M")).toBe(true);
    expect(texto).toContain("22");
    expect(texto).toContain("diciembre");
    expect(texto).toContain("2026");
    expect(formatearFechaDia("no-es-fecha")).toBe("no-es-fecha");
  });
});

describe("archivos reales en docs/actualizaciones", () => {
  it("el registro importa todos los JSON del directorio y ninguno sobra", () => {
    const dir = join(process.cwd(), "docs", "actualizaciones");
    const archivos = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .sort();
    expect(archivos.length).toBeGreaterThan(0);
    expect([...ARCHIVOS_ACTUALIZACIONES].map((f) => f.archivo).sort()).toEqual(archivos);
  });

  it("los archivos registrados validan sin errores y conservan las versiones de cada día", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const ayer = dias.find((d) => d.fecha === "2026-12-22");
    expect(ayer).toBeDefined();
    expect(ayer!.versiones.map((v) => v.version)).toContain("2026.12.22.1");
    expect(ayer!.versiones.map((v) => v.version)).toContain("2026.12.22.2");
    expect(ayer!.versiones.map((v) => v.version)).toContain("2026.12.22.3");
    expect(ayer!.versiones.map((v) => v.version)).toContain("2026.12.22.4");
    expect(ayer!.versiones.map((v) => v.version)).toContain("2026.12.22.5");

    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const agrupadas = leerActualizaciones();
    expect(agrupadas.map((d) => d.fecha)).toEqual(
      [...agrupadas.map((d) => d.fecha)].sort().reverse(),
    );
    expect(agrupadas[0]).toMatchObject({
      fecha: "2026-12-26",
      versiones: [
        "2026.12.26.6",
        "2026.12.26.5",
        "2026.12.26.4",
        "2026.12.26.3",
        "2026.12.26.2",
        "2026.12.26.1",
      ],
    });
    expect(agrupadas.find((d) => d.fecha === "2026-12-23")).toMatchObject({
      fecha: "2026-12-23",
      versiones: [
        "2026.12.23.17",
        "2026.12.23.16",
        "2026.12.23.15",
        "2026.12.23.14",
        "2026.12.23.13",
        "2026.12.23.12",
        "2026.12.23.11",
        "2026.12.23.10",
        "2026.12.23.9",
        "2026.12.23.8",
        "2026.12.23.7",
        "2026.12.23.6",
        "2026.12.23.5",
        "2026.12.23.4",
        "2026.12.23.3",
        "2026.12.23.2",
        "2026.12.23.1",
      ],
    });
    expect(agrupadas.find((d) => d.fecha === "2026-12-22")).toMatchObject({
      fecha: "2026-12-22",
      versiones: [
        "2026.12.22.5",
        "2026.12.22.4",
        "2026.12.22.3",
        "2026.12.22.2",
        "2026.12.22.1",
      ],
    });
  });

  it("conserva 2026.12.23.1 de #940 y 2026.12.23.2 de #939, y registra 2026.12.23.3 de SDD-0743/#941", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();

    const v1 = hoy!.versiones.find((v) => v.version === "2026.12.23.1");
    expect(v1).toBeDefined();
    expect(v1!.fecha).toBe("2026-12-23");
    expect(v1!.cambios).toHaveLength(7);
    expect(v1!.cambios.map((c) => c.titulo)).toEqual([
      "Sistema visual compartido de Studio",
      "Mi perfil y atajos más cómodos en móvil",
      "Administración y Ajustes con la cabecera compartida",
      "CRM sin desborde horizontal en móvil",
      "Almacén VE con tabla y KPIs adaptables",
      "Campanita de notificaciones completa en móvil",
      "Bandeja sin desborde horizontal en móvil",
    ]);
    for (const cambio of v1!.cambios) {
      expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/940");
      expect(cambio.modulo.trim().length).toBeGreaterThan(0);
      expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
      expect(["nueva-funcionalidad", "mejora", "correccion"]).toContain(cambio.tipo);
      if (cambio.enlace !== null) {
        expect(cambio.enlace.startsWith("/studio/")).toBe(true);
      }
    }
    const enlaces = Object.fromEntries(
      v1!.cambios.map((c) => [c.modulo, c.enlace]),
    );
    expect(enlaces).toMatchObject({
      Studio: null,
      "Mi perfil": null,
      Administración: "/studio/admin",
      CRM: "/studio/crm",
      "Almacén VE": "/studio/ve",
      Notificaciones: null,
      Bandeja: "/studio/bandeja",
    });

    const v2 = hoy!.versiones.find((v) => v.version === "2026.12.23.2");
    expect(v2).toBeDefined();
    expect(v2!.fecha).toBe("2026-12-23");
    expect(v2!.cambios).toHaveLength(1);
    const [cambio] = v2!.cambios;
    expect(cambio.titulo).toBe("Auditoría visual de web pública y móvil");
    expect(cambio.tipo).toBe("correccion");
    expect(cambio.modulo).toBe("Web pública");
    expect(cambio.enlace).toBeNull();
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/939");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);

    const v3 = hoy!.versiones.find((v) => v.version === "2026.12.23.3");
    expect(v3).toBeDefined();
    expect(v3!.fecha).toBe("2026-12-23");
    expect(v3!.cambios).toHaveLength(1);
    const [cambioOperaciones] = v3!.cambios;
    expect(cambioOperaciones.titulo).toBe("Auditoría visual de operaciones de Studio");
    expect(cambioOperaciones.tipo).toBe("correccion");
    expect(cambioOperaciones.modulo).toBe("Operaciones");
    expect(cambioOperaciones.enlace).toBeNull();
    expect(cambioOperaciones.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/941");
    expect(cambioOperaciones.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.4 de SDD-0744/#942 sin alterar .1, .2 y .3", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();

    const v4 = hoy!.versiones.find((v) => v.version === "2026.12.23.4");
    expect(v4).toBeDefined();
    expect(v4!.fecha).toBe("2026-12-23");
    expect(v4!.cambios).toHaveLength(1);
    const [cambioFinanzas] = v4!.cambios;
    expect(cambioFinanzas.titulo).toBe("Auditoría visual y de accesibilidad de finanzas en Studio");
    expect(cambioFinanzas.tipo).toBe("correccion");
    expect(cambioFinanzas.modulo).toBe("Finanzas");
    expect(cambioFinanzas.enlace).toBeNull();
    expect(cambioFinanzas.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/942");
    expect(cambioFinanzas.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.5 de SDD-0745/#943 sin alterar .1 a .4, conserva .6 de SDD-0746/#944 y registra .7 de SDD-0747/#945", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v5 = hoy!.versiones.find((v) => v.version === "2026.12.23.5");
    expect(v5).toBeDefined();
    expect(v5!.fecha).toBe("2026-12-23");
    expect(v5!.cambios).toHaveLength(1);
    const [cambioPortal] = v5!.cambios;
    expect(cambioPortal.titulo).toBe("Portal del cliente con mejor accesibilidad visual");
    expect(cambioPortal.tipo).toBe("correccion");
    expect(cambioPortal.modulo).toBe("Portal del cliente");
    expect(cambioPortal.enlace).toBeNull();
    expect(cambioPortal.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/943");
    expect(cambioPortal.descripcion.trim().length).toBeGreaterThan(0);

    const v6 = hoy!.versiones.find((v) => v.version === "2026.12.23.6");
    expect(v6).toBeDefined();
    expect(v6!.fecha).toBe("2026-12-23");
    expect(v6!.cambios).toHaveLength(1);
    const [cambioMovil] = v6!.cambios;
    expect(cambioMovil.titulo).toBe(
      "Accesibilidad visual y resiliencia de la app móvil",
    );
    expect(cambioMovil.tipo).toBe("correccion");
    expect(cambioMovil.modulo).toBe("App móvil");
    expect(cambioMovil.enlace).toBeNull();
    expect(cambioMovil.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/944");
    expect(cambioMovil.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.7 de SDD-0747/#945 sin alterar .1 a .6", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v7 = hoy!.versiones.find((v) => v.version === "2026.12.23.7");
    expect(v7).toBeDefined();
    expect(v7!.fecha).toBe("2026-12-23");
    expect(v7!.cambios).toHaveLength(1);
    const [cambioAviso] = v7!.cambios;
    expect(cambioAviso.titulo).toBe("Aviso compartido sin desborde en pantallas estrechas");
    expect(cambioAviso.tipo).toBe("correccion");
    expect(cambioAviso.modulo).toBe("Studio");
    expect(cambioAviso.enlace).toBeNull();
    expect(cambioAviso.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/945");
    expect(cambioAviso.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.8 de SDD-0748/#946 sin alterar .1 a .7", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v8 = hoy!.versiones.find((v) => v.version === "2026.12.23.8");
    expect(v8).toBeDefined();
    expect(v8!.fecha).toBe("2026-12-23");
    expect(v8!.cambios).toHaveLength(1);
    const [cambio] = v8!.cambios;
    expect(cambio.titulo).toBe("Estados financieros base estilo QuickBooks en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=estado-resultados");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/946");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.9 de SDD-0749 sin alterar .1 a .8", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v9 = hoy!.versiones.find((v) => v.version === "2026.12.23.9");
    expect(v9).toBeDefined();
    expect(v9!.fecha).toBe("2026-12-23");
    expect(v9!.cambios).toHaveLength(1);
    const [cambio] = v9!.cambios;
    expect(cambio.titulo).toBe("Ventas y gastos estilo QuickBooks en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=ventas-cliente");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/947");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.10 de SDD-0750 sin alterar .1 a .9", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v10 = hoy!.versiones.find((v) => v.version === "2026.12.23.10");
    expect(v10).toBeDefined();
    expect(v10!.fecha).toBe("2026-12-23");
    expect(v10!.cambios).toHaveLength(1);
    const [cambio] = v10!.cambios;
    expect(cambio.titulo).toBe("Libros contables estilo QuickBooks en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=libro-mayor");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/948");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.11 de SDD-0751 sin alterar .1 a .10", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v11 = hoy!.versiones.find((v) => v.version === "2026.12.23.11");
    expect(v11).toBeDefined();
    expect(v11!.fecha).toBe("2026-12-23");
    expect(v11!.cambios).toHaveLength(1);
    const [cambio] = v11!.cambios;
    expect(cambio.titulo).toBe("Flujo de caja directo en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=flujo-caja");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/949");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.12 de SDD-0752 sin alterar .1 a .11", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v12 = hoy!.versiones.find((v) => v.version === "2026.12.23.12");
    expect(v12).toBeDefined();
    expect(v12!.fecha).toBe("2026-12-23");
    expect(v12!.cambios).toHaveLength(1);
    const [cambio] = v12!.cambios;
    expect(cambio.titulo).toBe("Estado de flujos de efectivo de 3 secciones en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=estado-flujos-efectivo");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/950");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.13 de SDD-0754 sin alterar .1 a .12", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v13 = hoy!.versiones.find((v) => v.version === "2026.12.23.13");
    expect(v13).toBeDefined();
    expect(v13!.fecha).toBe("2026-12-23");
    expect(v13!.cambios).toHaveLength(1);
    const [cambio] = v13!.cambios;
    expect(cambio.titulo).toBe("Compras por proveedor y por producto en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=compras-proveedor");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/951");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.14 de SDD-0756 sin alterar .1 a .13", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v14 = hoy!.versiones.find((v) => v.version === "2026.12.23.14");
    expect(v14).toBeDefined();
    expect(v14!.fecha).toBe("2026-12-23");
    expect(v14!.cambios).toHaveLength(1);
    const [cambio] = v14!.cambios;
    expect(cambio.titulo).toBe("Saldos por cliente y por proveedor en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=saldos-cliente");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/953");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.15 de SDD-0753 sin alterar .1 a .14", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v15 = hoy!.versiones.find((v) => v.version === "2026.12.23.15");
    expect(v15).toBeDefined();
    expect(v15!.fecha).toBe("2026-12-23");
    expect(v15!.cambios).toHaveLength(1);
    const [cambio] = v15!.cambios;
    expect(cambio.titulo).toBe("Presupuesto vs real por cuenta y mes en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=presupuesto-vs-real");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/952");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.23.16 de SDD-0755 sin alterar .1 a .15", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v16 = hoy!.versiones.find((v) => v.version === "2026.12.23.16");
    expect(v16).toBeDefined();
    expect(v16!.fecha).toBe("2026-12-23");
    expect(v16!.cambios).toHaveLength(1);
    const [cambio] = v16!.cambios;
    expect(cambio.titulo).toBe("Reporte de conciliación bancaria en Reportes");
    expect(cambio.tipo).toBe("nueva-funcionalidad");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=conciliacion-bancaria");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/954");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });
  it("registra 2026.12.23.17 de SDD-0757 sin alterar .1 a .16", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-23");
    expect(hoy).toBeDefined();
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.23.1",
      "2026.12.23.2",
      "2026.12.23.3",
      "2026.12.23.4",
      "2026.12.23.5",
      "2026.12.23.6",
      "2026.12.23.7",
      "2026.12.23.8",
      "2026.12.23.9",
      "2026.12.23.10",
      "2026.12.23.11",
      "2026.12.23.12",
      "2026.12.23.13",
      "2026.12.23.14",
      "2026.12.23.15",
      "2026.12.23.16",
      "2026.12.23.17",
    ]);

    const v17 = hoy!.versiones.find((v) => v.version === "2026.12.23.17");
    expect(v17).toBeDefined();
    expect(v17!.fecha).toBe("2026-12-23");
    expect(v17!.cambios).toHaveLength(1);
    const [cambio] = v17!.cambios;
    expect(cambio.titulo).toBe(
      "Unificación de superficies de reportes financieros en el Módulo Reportes",
    );
    expect(cambio.tipo).toBe("mejora");
    expect(cambio.modulo).toBe("Finanzas");
    expect(cambio.enlace).toBe("/studio/reportes?cat=mod&rep=estado-resultados");
    expect(cambio.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/956");
    expect(cambio.descripcion.trim().length).toBeGreaterThan(0);
  });

  it("registra 2026.12.26.1 de SDD-0759 sin alterar 2026-12-23", () => {
    const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
    expect(errores).toEqual([]);
    const hoy = dias.find((d) => d.fecha === "2026-12-26");
    expect(hoy).toBeDefined();
    // Integración SDD-0760 + SDD-0761 + SDD-0762, DTD-AGT-036 y DTD-AGT-038: las seis versiones conviven.
    expect(hoy!.versiones.map((v) => v.version)).toEqual([
      "2026.12.26.1",
      "2026.12.26.2",
      "2026.12.26.3",
      "2026.12.26.4",
      "2026.12.26.5",
      "2026.12.26.6",
    ]);

    const v1 = hoy!.versiones.find((v) => v.version === "2026.12.26.1");
    expect(v1).toBeDefined();
    expect(v1!.fecha).toBe("2026-12-26");
    expect(v1!.cambios).toHaveLength(1);
    const [cambioRotulo] = v1!.cambios;
    expect(cambioRotulo.titulo).toBe(
      "El número de embarque identifica al contenedor en todo Studio",
    );
    expect(cambioRotulo.tipo).toBe("correccion");
    expect(cambioRotulo.modulo).toBe("Operaciones");
    expect(cambioRotulo.enlace).toBe("/studio/embarques");
    expect(cambioRotulo.pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/958");
    expect(cambioRotulo.descripcion.trim().length).toBeGreaterThan(0);

    // Centro de Reportes (.2) y buscador/memorizados (.3) se conservan.
    const v2 = hoy!.versiones.find((v) => v.version === "2026.12.26.2");
    expect(v2).toBeDefined();
    expect(v2!.cambios.map((c) => c.titulo)).toContain("Centro de Reportes");
    expect(v2!.cambios.find((c) => c.titulo === "Centro de Reportes")!.pr).toBeNull();
    const v3 = hoy!.versiones.find((v) => v.version === "2026.12.26.3");
    expect(v3).toBeDefined();
    expect(v3!.cambios.map((c) => c.titulo)).toContain("Buscador universal Ctrl+K en la cabecera");
    expect(v3!.cambios.map((c) => c.titulo)).toContain("Centro de Reportes Memorizados");

    // Persistencia de memorizados en servidor (.4, SDD-0762 integrada).
    const v4 = hoy!.versiones.find((v) => v.version === "2026.12.26.4");
    expect(v4).toBeDefined();
    expect(v4!.cambios.map((c) => c.titulo)).toContain(
      "Reportes memorizados con persistencia en el servidor",
    );
    expect(v4!.cambios.map((c) => c.titulo)).toContain(
      "Compartir y revocar accesos de un reporte memorizado",
    );
    expect(
      v4!.cambios.every((c) => c.pr === "https://github.com/SoftAgentes/DTDCARGO/pull/960"),
    ).toBe(true);

    // Bandejas de Chatwoot por persona (.5, DTD-AGT-036, PR #961).
    const v5 = hoy!.versiones.find((v) => v.version === "2026.12.26.5");
    expect(v5).toBeDefined();
    expect(v5!.cambios).toHaveLength(1);
    expect(v5!.cambios[0].pr).toBe("https://github.com/SoftAgentes/DTDCARGO/pull/961");

    // Navegación de Finanzas sin rótulo Tesorería y Rendiciones en Centro de reportes (.6, DTD-AGT-038, PR #962).
    const v6 = hoy!.versiones.find((v) => v.version === "2026.12.26.6");
    expect(v6).toBeDefined();
    expect(v6!.cambios.map((c) => c.titulo)).toEqual([
      "Menú de Finanzas sin el rótulo Tesorería",
      "Rendiciones ahora se abre desde Centro de reportes",
    ]);
    expect(
      v6!.cambios.every((c) => c.pr === "https://github.com/SoftAgentes/DTDCARGO/pull/962"),
    ).toBe(true);
  });
});
