import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { crearPuenteSupabase } from "../almacen-supabase";
import type { FilaAccesoServidor, FilaMemoriaServidor } from "../almacen-servidor";

interface Llamada {
  tabla: string;
  operacion: string;
  filtros: [string, unknown][];
  payload?: unknown;
}

/** Doble mínimo del cliente Supabase (sin red): encadena select/insert/update/delete. */
function clienteFicticio(
  respuestas: Record<string, unknown[]> = {},
  errores: Record<string, string> = {},
): { cliente: SupabaseClient; llamadas: Llamada[] } {
  const llamadas: Llamada[] = [];
  const from = (tabla: string) => {
    const llamada: Llamada = { tabla, operacion: "select", filtros: [] };
    const builder = {
      select() {
        llamada.operacion = "select";
        return builder;
      },
      insert(payload: unknown) {
        llamada.operacion = "insert";
        llamada.payload = payload;
        return builder;
      },
      update(payload: unknown) {
        llamada.operacion = "update";
        llamada.payload = payload;
        return builder;
      },
      delete() {
        llamada.operacion = "delete";
        return builder;
      },
      eq(columna: string, valor: unknown) {
        llamada.filtros.push([columna, valor]);
        return builder;
      },
      is(columna: string, valor: unknown) {
        llamada.filtros.push([columna, valor]);
        return builder;
      },
      then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
        llamadas.push({
          ...llamada,
          filtros: [...llamada.filtros],
          payload: llamada.payload,
        });
        const error = errores[tabla] ? { message: errores[tabla] } : null;
        const result =
          llamada.operacion === "select"
            ? { data: error ? null : (respuestas[tabla] ?? []), error }
            : { data: null, error };
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return builder;
  };
  return { cliente: { from } as unknown as SupabaseClient, llamadas };
}

const FILA: FilaMemoriaServidor = {
  id: "mem-1",
  tenant_id: "t-1",
  propietario_id: "u-1",
  nombre: "Resultados",
  reporte_id: "estado-resultados",
  ruta_base: "/studio/reportes/estado-resultados",
  periodo: { tipo: "relativo", preset: "mes-anterior" },
  filtros: { cliente: "DTD-0001" },
  orden: null,
  columnas: ["fecha"],
  agrupacion: null,
  moneda: "USD",
  comparacion: false,
  carpeta_id: null,
  visibilidad: "compartida",
  solo_destinatarios: true,
  autor: "Ana",
  creado_en: "2026-12-26T10:00:00.000Z",
  actualizado_en: "2026-12-26T10:00:00.000Z",
  eliminada_en: null,
  eliminada_por: null,
};

describe("adaptador Supabase del puerto de memorizados (SDD-0762)", () => {
  it("lista por tenant y devuelve las filas de la tabla", async () => {
    const { cliente, llamadas } = clienteFicticio({ reportes_memorizados: [FILA] });
    const puente = crearPuenteSupabase(cliente);
    const filas = await puente.listarMemorias("t-1");
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ id: "mem-1", solo_destinatarios: true });
    expect(llamadas[0]).toMatchObject({
      tabla: "reportes_memorizados",
      operacion: "select",
      filtros: [
        ["tenant_id", "t-1"],
        ["eliminada_en", null],
      ],
    });
  });

  it("inserta y actualiza solo la configuración permitida, filtrando por id y tenant", async () => {
    const { cliente, llamadas } = clienteFicticio();
    const puente = crearPuenteSupabase(cliente);
    await puente.insertarMemoria(FILA);
    expect(llamadas[0]).toMatchObject({ tabla: "reportes_memorizados", operacion: "insert" });
    expect(llamadas[0].payload).toMatchObject({ id: "mem-1", solo_destinatarios: true });

    await puente.actualizarMemoria({ ...FILA, nombre: "Renombrada" });
    const actualizacion = llamadas[1];
    expect(actualizacion.tabla).toBe("reportes_memorizados");
    expect(actualizacion.operacion).toBe("update");
    expect(actualizacion.filtros).toEqual([
      ["id", "mem-1"],
      ["tenant_id", "t-1"],
    ]);
    const cambios = actualizacion.payload as Record<string, unknown>;
    expect(cambios.nombre).toBe("Renombrada");
    expect(cambios.solo_destinatarios).toBe(true);
    expect(cambios).not.toHaveProperty("id");
    expect(cambios).not.toHaveProperty("tenant_id");
    expect(cambios).not.toHaveProperty("propietario_id");
    expect(cambios).not.toHaveProperty("creado_en");
    expect(cambios).not.toHaveProperty("cifras");
  });

  it("gestiona carpetas, historial y accesos con sus filtros de tenant", async () => {
    const { cliente, llamadas } = clienteFicticio();
    const puente = crearPuenteSupabase(cliente);

    await puente.insertarCarpeta({
      id: "car-1",
      tenant_id: "t-1",
      propietario_id: "u-1",
      nombre: "Finanzas",
      creado_en: "2026-12-26T10:00:00.000Z",
      actualizado_en: "2026-12-26T10:00:00.000Z",
    });
    await puente.actualizarCarpeta({
      id: "car-1",
      tenant_id: "t-1",
      propietario_id: "u-1",
      nombre: "Contabilidad",
      creado_en: "2026-12-26T10:00:00.000Z",
      actualizado_en: "2026-12-26T11:00:00.000Z",
    });
    await puente.eliminarCarpeta("car-1", "t-1");
    await puente.insertarHistorial([]);
    await puente.insertarHistorial([
      {
        memoria_id: "mem-1",
        tenant_id: "t-1",
        fecha: "2026-12-26T10:00:00.000Z",
        autor: "Ana",
        accion: "creada",
        detalle: "Reporte",
      },
    ]);
    const acceso: FilaAccesoServidor = {
      id: "acc-1",
      tenant_id: "t-1",
      memoria_id: "mem-1",
      sujeto_tipo: "usuario",
      sujeto_id: "u-2",
      permiso: "editar",
      otorgado_por: "Ana",
      otorgado_en: "2026-12-26T10:00:00.000Z",
      revocado_en: null,
      revocado_por: null,
      motivo_revocacion: null,
    };
    await puente.insertarAcceso(acceso);
    await puente.actualizarAcceso({
      ...acceso,
      revocado_en: "2026-12-26T12:00:00.000Z",
      revocado_por: "Ana",
      motivo_revocacion: "Fin",
    });

    const historialInsert = llamadas.filter((l) => l.tabla === "reportes_memorizados_historial");
    expect(historialInsert).toHaveLength(1); // el arreglo vacío no llama a la base
    expect(llamadas.find((l) => l.tabla === "reportes_memorizados_carpetas" && l.operacion === "delete"))
      .toMatchObject({ filtros: [["id", "car-1"], ["tenant_id", "t-1"]] });
    const updateAcceso = llamadas.find(
      (l) => l.tabla === "reportes_memorizados_accesos" && l.operacion === "update",
    )!;
    expect(updateAcceso.filtros).toEqual([
      ["id", "acc-1"],
      ["tenant_id", "t-1"],
    ]);
    expect(updateAcceso.payload).toEqual({
      permiso: "editar",
      revocado_en: "2026-12-26T12:00:00.000Z",
      revocado_por: "Ana",
      motivo_revocacion: "Fin",
    });
  });

  it("propaga errores de la base con contexto", async () => {
    const { cliente } = clienteFicticio({}, { reportes_memorizados: "relation does not exist" });
    const puente = crearPuenteSupabase(cliente);
    await expect(puente.listarMemorias("t-1")).rejects.toThrow(/relation does not exist/);
  });
});
