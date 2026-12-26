import { describe, expect, it } from "vitest";
import {
  CLAVE_ALMACEN_MEMORIAS,
  crearAlmacenLocal,
  crearCarpeta,
  crearMemoria,
  duplicarMemoria,
  editarMemoria,
  eliminarCarpeta,
  eliminarMemoria,
  listarCarpetasParaActor,
  listarMemoriasParaActor,
  parsearEstadoMemorias,
  renombrarCarpeta,
  renombrarMemoria,
  sanearFiltros,
} from "../almacen";
import { periodoAnterior, resolverPeriodo } from "../periodo";
import { puedeCompartirMemoria, puedeEditarMemoria, puedeEliminarMemoria, puedeVerMemoria } from "../permisos";
import { construirUrlMemoria, etiquetaPeriodoVigente } from "../resolver";
import type { ActorMemoria, EntradaMemoria, EstadoMemorias, PeriodoMemoria } from "../tipos";
import { CLAVE_RECIENTES } from "@/lib/studio/busqueda/recientes";

const ACTOR: ActorMemoria = {
  usuarioId: "u-1",
  tenantId: "t-1",
  autor: "Ana Pruebas",
  puedeVerReportes: true,
  puedeEditar: true,
};

const OTRO: ActorMemoria = {
  usuarioId: "u-2",
  tenantId: "t-1",
  autor: "Luis Pruebas",
  puedeVerReportes: true,
  puedeEditar: true,
};

const ENTRADA: EntradaMemoria = {
  nombre: "Resultados del mes anterior",
  reporteId: "estado-resultados",
  rutaBase: "/studio/reportes/estado-resultados",
  periodo: { tipo: "relativo", preset: "mes-anterior" },
  filtros: { cliente: ["DTD-0001", "DTD-0002"], estado: "abierto" },
  orden: { campo: "fecha", direccion: "desc" },
  columnas: ["fecha", "documento", "monto"],
  agrupacion: "ruta",
  moneda: "USD",
  comparacion: true,
  visibilidad: "personal",
};

describe("períodos relativos y fijos del reporte memorizado", () => {
  it("recalcula «mes anterior» según el día en que se abre, incluso en enero y bisiestos", () => {
    const p: PeriodoMemoria = { tipo: "relativo", preset: "mes-anterior" };
    expect(resolverPeriodo(p, "2026-12-26")).toEqual({ desde: "2026-11-01", hasta: "2026-11-30" });
    expect(resolverPeriodo(p, "2026-01-15")).toEqual({ desde: "2025-12-01", hasta: "2025-12-31" });
    expect(resolverPeriodo(p, "2024-03-10")).toEqual({ desde: "2024-02-01", hasta: "2024-02-29" });
  });

  it("resuelve el resto de presets y conserva el período fijo", () => {
    expect(resolverPeriodo({ tipo: "relativo", preset: "mes-actual" }, "2026-12-26")).toEqual({
      desde: "2026-12-01",
      hasta: "2026-12-31",
    });
    expect(resolverPeriodo({ tipo: "relativo", preset: "trimestre-anterior" }, "2026-01-10")).toEqual({
      desde: "2025-10-01",
      hasta: "2025-12-31",
    });
    expect(resolverPeriodo({ tipo: "relativo", preset: "ultimos-7-dias" }, "2026-12-26")).toEqual({
      desde: "2026-12-20",
      hasta: "2026-12-26",
    });
    expect(resolverPeriodo({ tipo: "relativo", preset: "ultimos-30-dias" }, "2026-12-26")).toEqual({
      desde: "2026-11-27",
      hasta: "2026-12-26",
    });
    expect(resolverPeriodo({ tipo: "relativo", preset: "ytd" }, "2026-12-26")).toEqual({
      desde: "2026-01-01",
      hasta: "2026-12-26",
    });
    expect(resolverPeriodo({ tipo: "fijo", desde: "2026-02-01", hasta: "2026-02-15" }, "2030-01-01")).toEqual({
      desde: "2026-02-01",
      hasta: "2026-02-15",
    });
    expect(() => resolverPeriodo({ tipo: "fijo", desde: "2026-03-01", hasta: "2026-02-01" }, "2026-12-26")).toThrow();
    expect(() => resolverPeriodo({ tipo: "fijo", desde: "2026-02-30", hasta: "2026-03-01" }, "2026-12-26")).toThrow();
    // Igual duración que el rango pedido (31 días), terminando el día anterior al inicio.
    expect(periodoAnterior("2026-12-01", "2026-12-31")).toEqual({ desde: "2026-10-31", hasta: "2026-11-30" });
  });
});

describe("guardar un reporte memorizado: nombre, configuración, autor y cambios", () => {
  it("guarda todos los campos pedidos y registra autor, fecha y primera entrada del historial", () => {
    const r = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, {
      id: "mem-1",
      ahora: "2026-12-26T10:00:00.000Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const m = r.memoria;
    expect(m).toMatchObject({
      id: "mem-1",
      nombre: "Resultados del mes anterior",
      reporteId: "estado-resultados",
      rutaBase: "/studio/reportes/estado-resultados",
      periodo: { tipo: "relativo", preset: "mes-anterior" },
      filtros: { cliente: ["DTD-0001", "DTD-0002"], estado: "abierto" },
      orden: { campo: "fecha", direccion: "desc" },
      columnas: ["fecha", "documento", "monto"],
      agrupacion: "ruta",
      moneda: "USD",
      comparacion: true,
      visibilidad: "personal",
      propietarioId: "u-1",
      tenantId: "t-1",
      autor: "Ana Pruebas",
      creadoEn: "2026-12-26T10:00:00.000Z",
      actualizadoEn: "2026-12-26T10:00:00.000Z",
    });
    expect(m.historial).toHaveLength(1);
    expect(m.historial[0]).toMatchObject({ autor: "Ana Pruebas", accion: "creada", fecha: "2026-12-26T10:00:00.000Z" });
  });

  it("nunca guarda cifras ni fechas resueltas de un período relativo", () => {
    const r = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, {
      id: "mem-1",
      ahora: "2026-12-26T10:00:00.000Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const serializado = JSON.stringify(r.estado);
    expect(serializado).not.toContain("2026-11-01");
    expect(serializado).not.toContain("2026-11-30");
    expect(serializado).not.toMatch(/cifras|totales|valores|filas|resultados\s*:/i);
    expect(Object.keys(r.memoria)).not.toContain("favorito");
    expect(Object.keys(r.memoria)).not.toContain("datos");
    expect(Object.keys(r.memoria)).not.toContain("cifras");
  });

  it("valida campos obligatorios, rutas y permisos", () => {
    const base = { memorias: [], carpetas: [] };
    expect(crearMemoria(base, { ...ENTRADA, nombre: "  " }, ACTOR).ok).toBe(false);
    expect(crearMemoria(base, { ...ENTRADA, reporteId: "" }, ACTOR).ok).toBe(false);
    expect(crearMemoria(base, { ...ENTRADA, rutaBase: "https://evil.example/x" }, ACTOR).ok).toBe(false);
    expect(crearMemoria(base, { ...ENTRADA, rutaBase: "//evil.example/x" }, ACTOR).ok).toBe(false);
    expect(crearMemoria(base, { ...ENTRADA, moneda: "EUR" as never }, ACTOR).ok).toBe(false);
    expect(crearMemoria(base, ENTRADA, { ...ACTOR, puedeVerReportes: false }).ok).toBe(false);
    expect(crearMemoria(base, ENTRADA, { ...ACTOR, puedeEditar: false }).ok).toBe(false);
    expect(crearMemoria(base, ENTRADA, { ...ACTOR, puedeVerReportes: false, puedeEditar: false }).ok).toBe(false);
    expect(sanearFiltros({ ok: "x", ["__proto__"]: "malo", raro: 123 })).toEqual({ ok: "x" });
  });

  it("registra cambios con autor y fecha al editar, renombrar, duplicar y eliminar", () => {
    const creada = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, {
      id: "mem-1",
      ahora: "2026-12-26T10:00:00.000Z",
    });
    if (!creada.ok) throw new Error("creación fallida");
    let estado = creada.estado;

    const editada = editarMemoria(
      estado,
      "mem-1",
      { periodo: { tipo: "relativo", preset: "mes-actual" }, moneda: "VES", comparacion: false },
      ACTOR,
      { ahora: "2026-12-26T11:00:00.000Z" },
    );
    expect(editada.ok).toBe(true);
    if (!editada.ok) return;
    estado = editada.estado;
    expect(editada.memoria.periodo).toEqual({ tipo: "relativo", preset: "mes-actual" });
    expect(editada.memoria.historial.at(-1)).toMatchObject({
      autor: "Ana Pruebas",
      accion: "editada",
      fecha: "2026-12-26T11:00:00.000Z",
    });
    expect(editada.memoria.historial.at(-1)!.detalle).toContain("periodo");

    const renombrada = renombrarMemoria(estado, "mem-1", "Nuevo nombre", ACTOR, {
      ahora: "2026-12-26T12:00:00.000Z",
    });
    expect(renombrada.ok).toBe(true);
    if (!renombrada.ok) return;
    estado = renombrada.estado;
    expect(renombrada.memoria.nombre).toBe("Nuevo nombre");
    expect(renombrada.memoria.historial.at(-1)).toMatchObject({ accion: "renombrada", autor: "Ana Pruebas" });

    // Otra persona del mismo tenant no puede editar ni renombrar la personal.
    expect(editarMemoria(estado, "mem-1", { nombre: "Intruso" }, OTRO).ok).toBe(false);
    expect(renombrarMemoria(estado, "mem-1", "Intruso", OTRO).ok).toBe(false);
    expect(eliminarMemoria(estado, "mem-1", OTRO).ok).toBe(false);

    // Una personal no se puede duplicar por otra persona; compartida sí.
    expect(duplicarMemoria(estado, "mem-1", OTRO, { id: "no-debe" }).ok).toBe(false);
    const compartida = editarMemoria(estado, "mem-1", { visibilidad: "compartida" }, ACTOR, {
      ahora: "2026-12-26T12:30:00.000Z",
    });
    expect(compartida.ok).toBe(true);
    if (!compartida.ok) return;
    estado = compartida.estado;
    expect(compartida.memoria.historial.at(-1)).toMatchObject({ accion: "visibilidad", autor: "Ana Pruebas" });

    const duplicada = duplicarMemoria(estado, "mem-1", OTRO, { id: "mem-2", ahora: "2026-12-26T13:00:00.000Z" });
    expect(duplicada.ok).toBe(true);
    if (!duplicada.ok) return;
    estado = duplicada.estado;
    expect(duplicada.memoria).toMatchObject({
      id: "mem-2",
      propietarioId: "u-2",
      autor: "Luis Pruebas",
      visibilidad: "personal",
      nombre: "Nuevo nombre (copia)",
    });
    expect(duplicada.memoria.historial.at(-1)).toMatchObject({ accion: "duplicada", autor: "Luis Pruebas" });

    const eliminada = eliminarMemoria(estado, "mem-1", ACTOR, { ahora: "2026-12-26T14:00:00.000Z" });
    expect(eliminada.ok).toBe(true);
    if (!eliminada.ok) return;
    estado = eliminada.estado;
    expect(listarMemoriasParaActor(estado, ACTOR).map((m) => m.id)).toEqual([]);
    const tombstone = estado.memorias.find((m) => m.id === "mem-1")!;
    expect(tombstone.eliminadaEn).toBe("2026-12-26T14:00:00.000Z");
    expect(tombstone.eliminadaPor).toBe("Ana Pruebas");
    expect(tombstone.historial.at(-1)).toMatchObject({ accion: "eliminada", autor: "Ana Pruebas" });
  });
});

describe("abrir memorizados con datos actualizados", () => {
  it("construye la URL con período recalculado y toda la configuración guardada", () => {
    const creada = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, { id: "mem-1" });
    if (!creada.ok) throw new Error("creación fallida");
    const m = creada.memoria;
    const url = construirUrlMemoria(m, "2026-12-26");
    const u = new URL(url, "https://dtd.local");
    expect(u.pathname).toBe("/studio/reportes/estado-resultados");
    expect(u.searchParams.get("desde")).toBe("2026-11-01");
    expect(u.searchParams.get("hasta")).toBe("2026-11-30");
    expect(u.searchParams.getAll("cliente")).toEqual(["DTD-0001", "DTD-0002"]);
    expect(u.searchParams.get("estado")).toBe("abierto");
    expect(u.searchParams.get("orden")).toBe("fecha:desc");
    expect(u.searchParams.get("columnas")).toBe("fecha,documento,monto");
    expect(u.searchParams.get("agrupacion")).toBe("ruta");
    expect(u.searchParams.get("moneda")).toBe("USD");
    expect(u.searchParams.get("comparacion")).toBe("1");
    expect(etiquetaPeriodoVigente(m, "2026-12-26")).toBe("2026-11-01 a 2026-11-30");
  });

  it("un período relativo cambia de fechas al abrirlo otro día; el fijo no", () => {
    const relativa = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, { id: "rel" });
    if (!relativa.ok) throw new Error("creación fallida");
    const urlDiciembre = construirUrlMemoria(relativa.memoria, "2026-12-26");
    const urlEnero = construirUrlMemoria(relativa.memoria, "2027-01-10");
    expect(urlDiciembre).toContain("desde=2026-11-01");
    expect(urlEnero).toContain("desde=2026-12-01");
    expect(urlEnero).toContain("hasta=2026-12-31");

    const fija = crearMemoria(
      { memorias: [], carpetas: [] },
      { ...ENTRADA, reporteId: "posicion-iva", rutaBase: "/studio/reportes/posicion-iva", periodo: { tipo: "fijo", desde: "2026-02-01", hasta: "2026-02-15" } },
      ACTOR,
      { id: "fija" },
    );
    if (!fija.ok) throw new Error("creación fallida");
    expect(construirUrlMemoria(fija.memoria, "2027-05-05")).toContain("desde=2026-02-01");
    expect(construirUrlMemoria(fija.memoria, "2027-05-05")).toContain("hasta=2026-02-15");
  });

  it("respeta parámetros propios de la ruta base sin dejar que un filtro pise el período", () => {
    const creada = crearMemoria(
      { memorias: [], carpetas: [] },
      {
        ...ENTRADA,
        rutaBase: "/studio/reportes/aging?lado=cxc",
        filtros: { desde: "2020-01-01", lado: "cxp", otro: "1" },
      },
      ACTOR,
      { id: "mem-aging" },
    );
    if (!creada.ok) throw new Error("creación fallida");
    const url = construirUrlMemoria(creada.memoria, "2026-12-26");
    const u = new URL(url, "https://dtd.local");
    expect(u.pathname).toBe("/studio/reportes/aging");
    expect(u.searchParams.get("lado")).toBe("cxp");
    expect(u.searchParams.get("desde")).toBe("2026-11-01");
    expect(u.searchParams.get("otro")).toBe("1");
  });
});

describe("vistas personales y compartidas, carpetas y almacén saneado", () => {
  function conCompartida() {
    const creada = crearMemoria(
      { memorias: [], carpetas: [] },
      { ...ENTRADA, visibilidad: "compartida" },
      ACTOR,
      { id: "mem-shared", ahora: "2026-12-26T10:00:00.000Z" },
    );
    if (!creada.ok) throw new Error("creación fallida");
    return creada.estado;
  }

  it("compartida se ve en el mismo tenant con permiso de reportes; nunca cruza tenant ni sin permiso", () => {
    const estado = conCompartida();
    const m = estado.memorias[0];
    expect(puedeVerMemoria(m, ACTOR)).toBe(true);
    expect(puedeVerMemoria(m, OTRO)).toBe(true);
    expect(puedeVerMemoria(m, { ...OTRO, tenantId: "t-2" })).toBe(false);
    expect(puedeVerMemoria(m, { ...OTRO, puedeVerReportes: false })).toBe(false);
    expect(puedeVerMemoria(m, { ...OTRO, reportesPermitidos: ["posicion-iva"] })).toBe(false);
    // Solo el propietario edita, renombra, comparte o elimina.
    expect(puedeEditarMemoria(m, OTRO)).toBe(false);
    expect(puedeCompartirMemoria(m, OTRO)).toBe(false);
    expect(puedeEliminarMemoria(m, OTRO)).toBe(false);
    expect(puedeEditarMemoria(m, ACTOR)).toBe(true);
    expect(listarMemoriasParaActor(estado, OTRO).map((x) => x.id)).toEqual(["mem-shared"]);
  });

  it("personal es invisible para los demás del mismo tenant", () => {
    const creada = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, { id: "mem-p" });
    if (!creada.ok) throw new Error("creación fallida");
    const m = creada.memoria;
    expect(puedeVerMemoria(m, OTRO)).toBe(false);
    expect(listarMemoriasParaActor(creada.estado, OTRO)).toEqual([]);
  });

  it("un perfil que solo ve reportes no puede crear, editar, duplicar, eliminar ni organizar carpetas", () => {
    const soloVista: ActorMemoria = { ...ACTOR, puedeEditar: false };
    const creada = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, { id: "mem-v" });
    if (!creada.ok) throw new Error("creación fallida");
    const m = creada.memoria;
    expect(puedeVerMemoria(m, soloVista)).toBe(true);
    expect(puedeEditarMemoria(m, soloVista)).toBe(false);
    expect(puedeEliminarMemoria(m, soloVista)).toBe(false);
    expect(puedeCompartirMemoria(m, soloVista)).toBe(false);
    expect(crearMemoria(creada.estado, ENTRADA, soloVista).ok).toBe(false);
    expect(editarMemoria(creada.estado, "mem-v", { nombre: "Otro" }, soloVista).ok).toBe(false);
    expect(renombrarMemoria(creada.estado, "mem-v", "Otro", soloVista).ok).toBe(false);
    expect(duplicarMemoria(creada.estado, "mem-v", soloVista).ok).toBe(false);
    expect(eliminarMemoria(creada.estado, "mem-v", soloVista).ok).toBe(false);
    expect(crearCarpeta(creada.estado, "Solo vista", soloVista).ok).toBe(false);
    const carpeta = crearCarpeta(creada.estado, "Carpeta", ACTOR, { id: "car-v" });
    if (!carpeta.ok) throw new Error("carpeta fallida");
    expect(renombrarCarpeta(carpeta.estado, "car-v", "Otra", soloVista).ok).toBe(false);
    expect(eliminarCarpeta(carpeta.estado, "car-v", soloVista).ok).toBe(false);
  });

  it("organiza en carpetas y al eliminarlas devuelve sus reportes a «sin carpeta» con historial", () => {
    const car = crearCarpeta({ memorias: [], carpetas: [] }, "Finanzas", ACTOR, { id: "car-1", ahora: "2026-12-26T09:00:00.000Z" });
    if (!car.ok) throw new Error("carpeta fallida");
    let estado: EstadoMemorias = car.estado;
    const mem = crearMemoria(estado, { ...ENTRADA, carpetaId: "car-1" }, ACTOR, { id: "mem-1" });
    if (!mem.ok) throw new Error("memoria fallida");
    estado = mem.estado;
    expect(listarCarpetasParaActor(estado, ACTOR).map((c) => c.nombre)).toEqual(["Finanzas"]);
    expect(listarCarpetasParaActor(estado, OTRO)).toEqual([]);
    expect(crearMemoria(estado, { ...ENTRADA, nombre: "Otra", carpetaId: "car-1" }, OTRO).ok).toBe(false);

    const renombrada = renombrarCarpeta(estado, "car-1", "Contabilidad", ACTOR, { ahora: "2026-12-26T09:30:00.000Z" });
    if (!renombrada.ok) throw new Error("renombre fallido");
    estado = renombrada.estado;
    expect(renombrada.carpeta.nombre).toBe("Contabilidad");
    expect(renombrarCarpeta(estado, "car-1", "Otra", OTRO).ok).toBe(false);

    const movida = editarMemoria(estado, "mem-1", { carpetaId: null }, ACTOR, { ahora: "2026-12-26T10:30:00.000Z" });
    if (!movida.ok) throw new Error("movida fallida");
    estado = movida.estado;
    expect(movida.memoria.carpetaId).toBeNull();
    expect(movida.memoria.historial.at(-1)!.detalle).toContain("carpetaId");

    // Volver a carpeta y eliminar la carpeta.
    const re = editarMemoria(estado, "mem-1", { carpetaId: "car-1" }, ACTOR);
    if (!re.ok) throw new Error("movida fallida");
    estado = re.estado;
    const del = eliminarCarpeta(estado, "car-1", ACTOR, { ahora: "2026-12-26T11:00:00.000Z" });
    expect(del.ok).toBe(true);
    if (!del.ok) return;
    expect(del.estado.carpetas).toEqual([]);
    expect(del.estado.memorias[0].carpetaId).toBeNull();
    expect(del.estado.memorias[0].historial.at(-1)).toMatchObject({ accion: "movida", autor: "Ana Pruebas" });
  });

  it("el almacén local sanea al leer: descarta cifras, filas o campos desconocidos", () => {
    const creada = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, { id: "mem-1" });
    if (!creada.ok) throw new Error("creación fallida");
    const conBasura = {
      ...creada.estado,
      cifras: { total: 123456 },
      memorias: [
        {
          ...creada.memoria,
          cifras: { total: 123456 },
          filas: [{ monto: 99 }],
          resultado: "viejo",
        },
      ],
    };
    const limpio = parsearEstadoMemorias(conBasura);
    expect(limpio.memorias).toHaveLength(1);
    expect(JSON.stringify(limpio)).not.toContain("123456");
    expect(JSON.stringify(limpio)).not.toContain('"filas"');
    expect(parsearEstadoMemorias("no-es-objeto")).toEqual({ memorias: [], carpetas: [] });
    expect(parsearEstadoMemorias({ memorias: [{ id: "roto" }], carpetas: [null] })).toEqual({ memorias: [], carpetas: [] });

    const store = new Map<string, string>();
    const almacen = crearAlmacenLocal({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
    });
    almacen.guardar("t-1", creada.estado);
    expect(store.get(`${CLAVE_ALMACEN_MEMORIAS}:t-1`)).toContain("mem-1");
    expect(almacen.cargar("t-1").memorias).toHaveLength(1);
    expect(almacen.cargar("otro-tenant").memorias).toEqual([]);
  });

  it("favoritos y recientes son distintos de los memorizados", () => {
    expect(CLAVE_ALMACEN_MEMORIAS).not.toBe(CLAVE_RECIENTES);
    const creada = crearMemoria({ memorias: [], carpetas: [] }, ENTRADA, ACTOR, { id: "mem-1" });
    if (!creada.ok) throw new Error("creación fallida");
    expect("favorito" in creada.memoria).toBe(false);
    expect("reciente" in creada.memoria).toBe(false);
    expect(Object.keys(creada.memoria)).not.toContain("favoritos");
  });
});
