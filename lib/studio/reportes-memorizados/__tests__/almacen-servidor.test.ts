import { describe, expect, it } from "vitest";
import {
  crearAlmacenServidor,
  type FilaAccesoServidor,
  type FilaCarpetaServidor,
  type FilaHistorialServidor,
  type FilaMemoriaServidor,
  type PuenteMemoriasServidor,
} from "../almacen-servidor";
import type { ActorMemoria, EntradaMemoria } from "../tipos";

const ANA: ActorMemoria = {
  usuarioId: "u-1",
  tenantId: "t-1",
  autor: "Ana Pruebas",
  puedeVerReportes: true,
  puedeEditar: true,
  rol: "accounting",
  equipos: ["finanzas"],
};

const LUIS: ActorMemoria = {
  usuarioId: "u-2",
  tenantId: "t-1",
  autor: "Luis Pruebas",
  puedeVerReportes: true,
  puedeEditar: true,
  rol: "operations",
  equipos: ["operaciones"],
};

const OTRO_TENANT: ActorMemoria = {
  usuarioId: "u-3",
  tenantId: "t-2",
  autor: "Clara Pruebas",
  puedeVerReportes: true,
  puedeEditar: true,
  rol: "admin",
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

/** Doble en memoria con datos ficticios; imita la RLS filtrando por tenant. */
function crearPuenteFicticio() {
  const memorias: FilaMemoriaServidor[] = [];
  const carpetas: FilaCarpetaServidor[] = [];
  const historial: FilaHistorialServidor[] = [];
  const accesos: FilaAccesoServidor[] = [];

  const puente: PuenteMemoriasServidor = {
    async listarMemorias(tenantId) {
      return memorias.filter((m) => m.tenant_id === tenantId).map((m) => ({ ...m }));
    },
    async listarCarpetas(tenantId) {
      return carpetas.filter((c) => c.tenant_id === tenantId).map((c) => ({ ...c }));
    },
    async listarHistorial(tenantId) {
      return historial.filter((h) => h.tenant_id === tenantId).map((h) => ({ ...h }));
    },
    async listarAccesos(tenantId) {
      return accesos.filter((a) => a.tenant_id === tenantId).map((a) => ({ ...a }));
    },
    async insertarMemoria(fila) {
      memorias.push({ ...fila });
    },
    async actualizarMemoria(fila) {
      const i = memorias.findIndex((m) => m.id === fila.id && m.tenant_id === fila.tenant_id);
      if (i < 0) throw new Error("memoria inexistente");
      memorias[i] = { ...fila };
    },
    async insertarCarpeta(fila) {
      carpetas.push({ ...fila });
    },
    async actualizarCarpeta(fila) {
      const i = carpetas.findIndex((c) => c.id === fila.id && c.tenant_id === fila.tenant_id);
      if (i < 0) throw new Error("carpeta inexistente");
      carpetas[i] = { ...fila };
    },
    async eliminarCarpeta(id, tenantId) {
      const i = carpetas.findIndex((c) => c.id === id && c.tenant_id === tenantId);
      if (i >= 0) carpetas.splice(i, 1);
    },
    async insertarHistorial(filas) {
      for (const fila of filas) historial.push({ ...fila });
    },
    async insertarAcceso(fila) {
      accesos.push({ ...fila });
    },
    async actualizarAcceso(fila) {
      const i = accesos.findIndex((a) => a.id === fila.id && a.tenant_id === fila.tenant_id);
      if (i < 0) throw new Error("acceso inexistente");
      accesos[i] = { ...fila };
    },
  };

  return { puente, memorias, carpetas, historial, accesos };
}

const T0 = "2026-12-26T10:00:00.000Z";
const T1 = "2026-12-26T11:00:00.000Z";
const T2 = "2026-12-26T12:00:00.000Z";

describe("almacén del servidor de Reportes Memorizados (SDD-0762)", () => {
  it("persiste SOLO configuración, sanea filtros prohibidos y nunca guarda cifras ni fechas resueltas", async () => {
    const { puente, memorias, historial } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    const entradaConBasura = {
      ...ENTRADA,
      filtros: { cliente: "DTD-0001", cifras: "123456", filas: "x", totales: "999", estado: "abierto" },
      cifras: { total: 123456 },
      filas: [{ monto: 99 }],
    } as EntradaMemoria;

    const r = await almacen.crear(entradaConBasura, ANA, { id: "mem-1", ahora: T0 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;

    expect(memorias).toHaveLength(1);
    const fila = memorias[0];
    expect(Object.keys(fila).sort()).toEqual(
      [
        "actualizado_en",
        "agrupacion",
        "autor",
        "carpeta_id",
        "columnas",
        "comparacion",
        "creado_en",
        "eliminada_en",
        "eliminada_por",
        "filtros",
        "id",
        "moneda",
        "nombre",
        "orden",
        "periodo",
        "propietario_id",
        "reporte_id",
        "ruta_base",
        "solo_destinatarios",
        "tenant_id",
        "visibilidad",
      ].sort(),
    );
    const serializado = JSON.stringify(memorias);
    expect(serializado).not.toContain("123456");
    expect(serializado).not.toContain("cifras");
    expect(serializado).not.toContain("filas");
    expect(serializado).not.toContain("totales");
    expect(fila.periodo).toEqual({ tipo: "relativo", preset: "mes-anterior" });
    expect(serializado).not.toContain("2026-11-01");
    expect(serializado).not.toContain("2026-11-30");
    expect(fila.propietario_id).toBe("u-1");
    expect(fila.tenant_id).toBe("t-1");
    expect(fila.filtros).toEqual({ cliente: "DTD-0001", estado: "abierto" });
    expect(historial).toHaveLength(1);
    expect(historial[0]).toMatchObject({ memoria_id: "mem-1", autor: "Ana Pruebas", accion: "creada" });
  });

  it("rechaza crear o mutar sin permiso vigente de ver reportes o sin edición", async () => {
    const { puente, memorias } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    const sinVer = await almacen.crear(ENTRADA, { ...ANA, puedeVerReportes: false });
    expect(sinVer.ok).toBe(false);
    const sinEditar = await almacen.crear(ENTRADA, { ...ANA, puedeEditar: false });
    expect(sinEditar.ok).toBe(false);
    expect(memorias).toHaveLength(0);

    const creada = await almacen.crear(ENTRADA, ANA, { id: "mem-1", ahora: T0 });
    if (!creada.ok) throw new Error("creación fallida");
    const soloVista = await almacen.editar("mem-1", { nombre: "Otro" }, { ...ANA, puedeEditar: false }, { ahora: T1 });
    expect(soloVista.ok).toBe(false);
    const rutaExterna = await almacen.crear({ ...ENTRADA, rutaBase: "https://evil.example/x" }, ANA);
    expect(rutaExterna.ok).toBe(false);
    const monedaMala = await almacen.crear({ ...ENTRADA, moneda: "EUR" as never }, ANA);
    expect(monedaMala.ok).toBe(false);
  });

  it("personal solo la ve su dueño; compartida sin destinos se ve en el tenant con permiso de reportes", async () => {
    const { puente } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);

    await almacen.crear(ENTRADA, ANA, { id: "mem-p", ahora: T0 });
    expect((await almacen.cargar(ANA)).memorias.map((m) => m.id)).toEqual(["mem-p"]);
    expect((await almacen.cargar(LUIS)).memorias).toEqual([]);
    expect((await almacen.cargar(OTRO_TENANT)).memorias).toEqual([]);
    expect((await almacen.cargar({ ...LUIS, puedeVerReportes: false })).memorias).toEqual([]);
    // Otro tenant no puede editar ni eliminar una memoria ajena.
    expect((await almacen.editar("mem-p", { nombre: "Intruso" }, OTRO_TENANT)).ok).toBe(false);
    expect((await almacen.eliminar("mem-p", LUIS)).ok).toBe(false);

    await almacen.crear({ ...ENTRADA, nombre: "Compartida", visibilidad: "compartida" }, ANA, {
      id: "mem-s",
      ahora: T1,
    });
    expect((await almacen.cargar(LUIS)).memorias.map((m) => m.id)).toEqual(["mem-s"]);
    expect((await almacen.cargar(OTRO_TENANT)).memorias).toEqual([]);
    expect((await almacen.cargar({ ...LUIS, puedeVerReportes: false })).memorias).toEqual([]);
  });

  it("comparte por rol, equipo y usuario; permite ver/editar y revoca el acceso con rastro", async () => {
    const { puente, accesos, historial } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    const creada = await almacen.crear({ ...ENTRADA, visibilidad: "compartida" }, ANA, {
      id: "mem-c",
      ahora: T0,
    });
    if (!creada.ok) throw new Error("creación fallida");

    // Con destinos explícitos, solo coinciden las comparticiones activas.
    const verRol = await almacen.compartir(
      "mem-c",
      [{ sujetoTipo: "rol", sujetoId: "accounting", permiso: "ver" }],
      ANA,
      { ahora: T1 },
    );
    expect(verRol.ok).toBe(true);
    expect((await almacen.cargar({ ...LUIS, rol: "accounting" })).memorias.map((m) => m.id)).toEqual(["mem-c"]);
    expect((await almacen.cargar(LUIS)).memorias).toEqual([]);
    // Otra persona distinta del dueño no puede compartir ni revocar.
    expect(
      (
        await almacen.compartir(
          "mem-c",
          [{ sujetoTipo: "usuario", sujetoId: "u-2", permiso: "editar" }],
          { ...LUIS, rol: "accounting" },
        )
      ).ok,
    ).toBe(false);

    // Compartir con un equipo.
    const verEquipo = await almacen.compartir(
      "mem-c",
      [{ sujetoTipo: "equipo", sujetoId: "finanzas", permiso: "ver" }],
      ANA,
      { ahora: T1 },
    );
    expect(verEquipo.ok).toBe(true);
    expect((await almacen.cargar({ ...LUIS, equipos: ["finanzas"] })).memorias.map((m) => m.id)).toEqual(["mem-c"]);

    // Compartir con un usuario con permiso editar: puede editar, pero no compartir.
    const editarUsuario = await almacen.compartir(
      "mem-c",
      [{ sujetoTipo: "usuario", sujetoId: "u-2", permiso: "editar" }],
      ANA,
      { ahora: T1 },
    );
    expect(editarUsuario.ok).toBe(true);
    const edicion = await almacen.editar("mem-c", { nombre: "Editada por Luis" }, LUIS, { ahora: T2 });
    expect(edicion.ok).toBe(true);
    if (!edicion.ok) return;
    expect(edicion.memoria.nombre).toBe("Editada por Luis");
    expect(edicion.memoria.historial.at(-1)).toMatchObject({ autor: "Luis Pruebas", accion: "editada" });
    expect((await almacen.compartir("mem-c", [{ sujetoTipo: "rol", sujetoId: "operations", permiso: "ver" }], LUIS)).ok).toBe(false);

    // Revocar el acceso de usuario le quita la visibilidad y deja rastro.
    const accesoLuis = accesos.find((a) => a.sujeto_tipo === "usuario" && a.sujeto_id === "u-2")!;
    const revocado = await almacen.revocarAcceso(accesoLuis.id, ANA, "Ya no requiere acceso", { ahora: T2 });
    expect(revocado.ok).toBe(true);
    if (!revocado.ok) return;
    expect(revocado.estado.accesos.find((a) => a.id === accesoLuis.id)).toMatchObject({
      revocadoEn: T2,
      revocadoPor: "Ana Pruebas",
      motivoRevocacion: "Ya no requiere acceso",
    });
    expect((await almacen.cargar(LUIS)).memorias).toEqual([]);
    expect(historial.at(-1)).toMatchObject({ accion: "acceso-revocado", autor: "Ana Pruebas" });
    // No se puede revocar dos veces ni por alguien que no es dueño.
    const accesoEquipo = accesos.find((a) => a.sujeto_tipo === "equipo")!;
    expect((await almacen.revocarAcceso(accesoEquipo.id, { ...LUIS, rol: "accounting" })).ok).toBe(false);
    expect((await almacen.revocarAcceso(accesoLuis.id, ANA)).ok).toBe(false);
  });

  it("revocar el último acceso NO deja la vista visible para todo el tenant (fail-closed)", async () => {
    const { puente, accesos } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    // Compartida abierta: Luis (mismo tenant, con lectura de dinero) la ve.
    await almacen.crear({ ...ENTRADA, visibilidad: "compartida" }, ANA, { id: "mem-r", ahora: T0 });
    expect((await almacen.cargar(LUIS)).memorias.map((m) => m.id)).toEqual(["mem-r"]);

    // Al compartir con un destino explícito queda restringida.
    const compartida = await almacen.compartir(
      "mem-r",
      [{ sujetoTipo: "usuario", sujetoId: "u-9", permiso: "ver" }],
      ANA,
      { ahora: T1 },
    );
    expect(compartida.ok).toBe(true);
    expect((await almacen.cargar(LUIS)).memorias).toEqual([]);
    expect((await almacen.cargar({ ...LUIS, usuarioId: "u-9" })).memorias.map((m) => m.id)).toEqual(["mem-r"]);

    // Revocar el único acceso: la vista queda privada al propietario, nunca pública.
    const acceso = accesos.find((a) => a.sujeto_id === "u-9")!;
    const revocado = await almacen.revocarAcceso(acceso.id, ANA, "Fin del acceso", { ahora: T2 });
    expect(revocado.ok).toBe(true);
    if (!revocado.ok) return;
    expect(revocado.estado.memorias.find((m) => m.id === "mem-r")?.soloDestinatarios).toBe(true);
    expect((await almacen.cargar(LUIS)).memorias).toEqual([]);
    expect((await almacen.cargar({ ...LUIS, usuarioId: "u-9" })).memorias).toEqual([]);
    expect((await almacen.cargar({ ...LUIS, rol: "accounting" })).memorias).toEqual([]);
    expect((await almacen.cargar(ANA)).memorias.map((m) => m.id)).toEqual(["mem-r"]);
  });

  it("un beneficiario con permiso editar conserva la carpeta del dueño y no puede cambiarla", async () => {
    const { puente } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    const carpeta = await almacen.crearCarpeta("Finanzas", ANA, { id: "car-1", ahora: T0 });
    if (!carpeta.ok) throw new Error("carpeta fallida");
    await almacen.crear({ ...ENTRADA, carpetaId: "car-1", visibilidad: "compartida" }, ANA, {
      id: "mem-carpeta",
      ahora: T0,
    });
    const compartida = await almacen.compartir(
      "mem-carpeta",
      [{ sujetoTipo: "usuario", sujetoId: "u-2", permiso: "editar" }],
      ANA,
      { ahora: T1 },
    );
    expect(compartida.ok).toBe(true);

    // Luis no tiene la carpeta de Ana en su estado visible, pero puede editar el contenido.
    expect((await almacen.cargar(LUIS)).carpetas).toEqual([]);
    const editada = await almacen.editar(
      "mem-carpeta",
      { nombre: "Editada por beneficiario", moneda: "VES" },
      LUIS,
      { ahora: T1 },
    );
    expect(editada.ok).toBe(true);
    if (!editada.ok) return;
    expect(editada.memoria.nombre).toBe("Editada por beneficiario");
    expect(editada.memoria.carpetaId).toBe("car-1");
    expect(editada.memoria.propietarioId).toBe("u-1");

    // Intentar moverla a otra carpeta o cambiar visibilidad queda solo para el dueño.
    expect((await almacen.editar("mem-carpeta", { carpetaId: null }, LUIS, { ahora: T1 })).ok).toBe(false);
    expect((await almacen.editar("mem-carpeta", { visibilidad: "personal" }, LUIS, { ahora: T1 })).ok).toBe(false);
    // El dueño sí puede cambiar la carpeta.
    const movidaDueno = await almacen.editar("mem-carpeta", { carpetaId: null }, ANA, { ahora: T2 });
    expect(movidaDueno.ok).toBe(true);
    if (movidaDueno.ok) expect(movidaDueno.memoria.carpetaId).toBeNull();
  });

  it("gestiona carpetas del dueño y al eliminarlas mueve sus memorias a «sin carpeta» con historial", async () => {
    const { puente, carpetas } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    const carpeta = await almacen.crearCarpeta("Finanzas", ANA, { id: "car-1", ahora: T0 });
    if (!carpeta.ok) throw new Error("carpeta fallida");
    expect((await almacen.crearCarpeta("Otra", LUIS, { id: "car-2" })).ok).toBe(true);
    expect((await almacen.crearCarpeta("finanzas", ANA)).ok).toBe(false);

    const mem = await almacen.crear({ ...ENTRADA, carpetaId: "car-1" }, ANA, { id: "mem-1", ahora: T0 });
    expect(mem.ok).toBe(true);
    // Otra persona del tenant no puede usar la carpeta ajena.
    expect((await almacen.crear({ ...ENTRADA, nombre: "Ajena", carpetaId: "car-1" }, LUIS)).ok).toBe(false);
    expect((await almacen.cargar(LUIS)).carpetas.map((c) => c.id)).toEqual(["car-2"]);

    const renombrada = await almacen.renombrarCarpeta("car-1", "Contabilidad", ANA, { ahora: T1 });
    expect(renombrada.ok).toBe(true);
    expect((await almacen.renombrarCarpeta("car-1", "X", LUIS)).ok).toBe(false);

    const eliminada = await almacen.eliminarCarpeta("car-1", ANA, { ahora: T2 });
    expect(eliminada.ok).toBe(true);
    if (!eliminada.ok) return;
    expect(eliminada.estado.memorias[0].carpetaId).toBeNull();
    expect(eliminada.estado.memorias[0].historial.at(-1)).toMatchObject({
      accion: "movida",
      autor: "Ana Pruebas",
    });
    expect(carpetas.map((c) => c.id)).toEqual(["car-2"]);
  });

  it("duplicar crea una copia personal a nombre de quien duplica", async () => {
    const { puente, memorias } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    await almacen.crear({ ...ENTRADA, visibilidad: "compartida" }, ANA, { id: "mem-origen", ahora: T0 });
    const copia = await almacen.duplicar("mem-origen", LUIS, { id: "mem-copia", ahora: T1 });
    expect(copia.ok).toBe(true);
    if (!copia.ok) return;
    expect(copia.memoria).toMatchObject({
      id: "mem-copia",
      propietarioId: "u-2",
      tenantId: "t-1",
      autor: "Luis Pruebas",
      visibilidad: "personal",
      nombre: "Resultados del mes anterior (copia)",
    });
    expect(copia.memoria.historial.at(-1)).toMatchObject({ accion: "duplicada", autor: "Luis Pruebas" });
    expect(memorias).toHaveLength(2);
    expect((await almacen.cargar(ANA)).memorias.map((m) => m.id)).not.toContain("mem-copia");
  });

  it("al leer del servidor descarta columnas o claves desconocidas (cifras, filas, resultados)", async () => {
    const { puente, memorias } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    await almacen.crear(ENTRADA, ANA, { id: "mem-1", ahora: T0 });
    memorias[0] = {
      ...memorias[0],
      filtros: { cliente: "DTD-0001", cifras: 123456, filas: ["a"], resultados: "viejo" },
      cifras: 123456,
      filas: [{ monto: 99 }],
    } as FilaMemoriaServidor;
    const estado = await almacen.cargar(ANA);
    expect(estado.memorias).toHaveLength(1);
    const serializado = JSON.stringify(estado);
    expect(serializado).not.toContain("123456");
    expect(serializado).not.toContain('"filas"');
    expect(serializado).not.toContain('"resultados":');
    expect(serializado).not.toContain("viejo");
    expect(estado.memorias[0].filtros).toEqual({ cliente: "DTD-0001" });
  });

  it("renombrar, editar y eliminar registran autor, fecha y acciones en el historial", async () => {
    const { puente, historial } = crearPuenteFicticio();
    const almacen = crearAlmacenServidor(puente);
    await almacen.crear(ENTRADA, ANA, { id: "mem-1", ahora: T0 });
    const editada = await almacen.editar(
      "mem-1",
      { periodo: { tipo: "relativo", preset: "mes-actual" }, moneda: "VES" },
      ANA,
      { ahora: T1 },
    );
    expect(editada.ok).toBe(true);
    const renombrada = await almacen.renombrar("mem-1", "Nuevo nombre", ANA, { ahora: T1 });
    expect(renombrada.ok).toBe(true);
    const eliminada = await almacen.eliminar("mem-1", ANA, { ahora: T2 });
    expect(eliminada.ok).toBe(true);
    const filas = historial.filter((h) => h.memoria_id === "mem-1");
    expect(filas.map((f) => f.accion)).toEqual(["creada", "editada", "renombrada", "eliminada"]);
    expect(filas.at(-1)).toMatchObject({ autor: "Ana Pruebas", fecha: T2 });
    expect((await almacen.cargar(ANA)).memorias).toEqual([]);
  });
});
