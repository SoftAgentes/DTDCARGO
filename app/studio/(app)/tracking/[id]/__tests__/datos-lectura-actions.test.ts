import { beforeEach, describe, expect, it, vi } from "vitest";
import { dobleSupabase, type OpcionesDoble } from "@/lib/studio/__tests__/privacidad-cn-double";
import { leerDatosEnvio } from "../datos-lectura-actions";

const h = vi.hoisted(() => ({
  cliente: vi.fn(),
  vista: vi.fn(),
  edicion: vi.fn(),
  carga: vi.fn(),
}));
vi.mock("@/lib/db/server", () => ({ createClient: h.cliente }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleViewDenial: h.vista, moduleEditGate: h.edicion }));
vi.mock("@/lib/studio/medidas-embarque-queries", () => ({ leerCargaDelEmbarque: h.carga }));

const id = "df000000-0000-4000-8000-000000000001";
const idOtro = "df000000-0000-4000-8000-000000000002";
const tenant = "tenant-activo-ficticio";
const usuario = "usuario-activo-ficticio";
const membresia = { tenant_id: tenant, user_id: usuario, region: "ve", role: "ops", disabled_at: null };
const fila = {
  id,
  tenant_id: tenant,
  deleted_at: null,
  origin: "Origen ficticio",
  destination: "Destino ficticio",
  notes: "Nota ficticia",
  vehicle_category: "gandola",
  vehicle_model: "Modelo ficticio",
  status: "in_transit",
  shipment_service: "transporte_terrestre",
  destination_gps: "GPS ficticio reservado",
  weight_kg: 0,
  volume_m3: 1.25,
  client_name: "Cliente ficticio reservado",
  delivery_address: "Dirección ficticia reservada",
  pod_signed_by: "Firma ficticia reservada",
};
const contexto = { nombresOcultos: false, enContenedor: false };

function preparar(opciones: OpcionesDoble = {}) {
  const doble = dobleSupabase({
    userId: usuario,
    ...opciones,
    tablas: { user_tenants: [membresia], shipments: [fila], ...opciones.tablas },
  });
  type ClienteDoble = { from: (tabla: string) => { select: (columnas: string) => unknown } };
  const cliente = doble.client as ClienteDoble;
  const selecciones: Array<{ tabla: string; columnas: string[] }> = [];
  h.cliente.mockResolvedValue({
    ...cliente,
    from(tabla: string) {
      const tablaDoble = cliente.from(tabla);
      return {
        ...tablaDoble,
        select(columnas: string) {
          selecciones.push({ tabla, columnas: columnas.split(",").map(columna => columna.trim()) });
          return tablaDoble.select(columnas);
        },
      };
    },
  });
  return { ...doble, selecciones };
}

beforeEach(() => {
  vi.resetAllMocks();
  h.vista.mockResolvedValue(null);
  h.edicion.mockResolvedValue({ ok: true, tenantId: tenant, userId: usuario, role: "ops" });
  h.carga.mockResolvedValue({ enContenedor: false });
});

describe("relectura explícita de Datos", () => {
  it.each(["vista", "edición", "membresía", "región", "carga"] as const)("revalida %s entre intentos sin reutilizar acceso anterior", async cambio => {
    const doble = preparar();
    expect((await leerDatosEnvio(id, contexto)).ok).toBe(true);
    const consultasPrevias = doble.selecciones.length;
    if (cambio === "vista") h.vista.mockResolvedValue("denegado");
    if (cambio === "edición") h.edicion.mockResolvedValue({ ok: false });
    if (cambio === "membresía") h.edicion.mockResolvedValue({ ok: true, tenantId: "otro-tenant", userId: usuario, role: "ops" });
    if (cambio === "región") {
      preparar({ tablas: { user_tenants: [{ ...membresia, region: "cn" }] } });
    }
    if (cambio === "carga") h.carga.mockResolvedValue({ enContenedor: true });
    expect(await leerDatosEnvio(id, contexto)).toEqual({ ok: false, error: "Cambió el acceso o la carga del envío. Recarga la ficha para continuar." });
    expect(h.cliente).toHaveBeenCalledTimes(2);
    expect(h.vista).toHaveBeenCalledTimes(2);
    if (cambio === "vista" || cambio === "edición") expect(doble.selecciones).toHaveLength(consultasPrevias);
    expect(doble.escrituras).toEqual([]);
  });

  it("deniega un rol de membresía discordante y una excepción sin filtrar detalles", async () => {
    const doble = preparar({ tablas: { user_tenants: [{ ...membresia, role: "admin" }] } });
    expect((await leerDatosEnvio(id, contexto)).ok).toBe(false);
    expect(doble.lecturas).not.toContain("shipments");
    h.cliente.mockRejectedValue(new Error("detalle interno reservado"));
    expect(await leerDatosEnvio(id, contexto)).toEqual({ ok: false, error: "No pudimos actualizar los datos. Intenta de nuevo." });
  });
  it("lee y devuelve exclusivamente las columnas necesarias del envío solicitado", async () => {
    const doble = preparar({ tablas: { shipments: [{ ...fila, id: idOtro, destination: "Otro envío" }, fila] } });
    const respuesta = await leerDatosEnvio(id, contexto);
    expect(respuesta).toEqual({
      ok: true,
      datos: {
        origin: fila.origin, destination: fila.destination, notes: fila.notes,
        vehicle_category: fila.vehicle_category, vehicle_model: fila.vehicle_model,
        status: fila.status, shipment_service: fila.shipment_service,
        destination_gps: fila.destination_gps, weight_kg: 0, volume_m3: 1.25,
      },
    });
    expect(doble.selecciones.find(x => x.tabla === "shipments")?.columnas.sort()).toEqual(
      Object.keys((respuesta as { datos: object }).datos).sort(),
    );
    expect(h.vista).toHaveBeenCalledWith(expect.anything(), "tracking");
    expect(h.edicion).toHaveBeenCalledWith(expect.anything(), "tracking");
    expect(doble.escrituras).toEqual([]);
    expect(doble.rpcLlamadas).toEqual([]);
  });

  it.each(["vista", "edición", "tenant"] as const)("denegación de %s impide consultar datos", async candado => {
    const doble = preparar();
    if (candado === "vista") h.vista.mockResolvedValue("Detalle reservado del guard");
    else if (candado === "edición") h.edicion.mockResolvedValue({ ok: false, denied: "Detalle reservado del guard" });
    else h.edicion.mockResolvedValue({ ok: true, role: "ops", userId: usuario, tenantId: "" });
    expect(await leerDatosEnvio(id, contexto)).toEqual({
      ok: false, error: "Cambió el acceso o la carga del envío. Recarga la ficha para continuar.",
    });
    expect(doble.selecciones).toEqual([]);
    expect(h.carga).not.toHaveBeenCalled();
  });

  it.each([
    { ...fila, tenant_id: "tenant-ajeno-ficticio" },
    { ...fila, deleted_at: "2026-11-24T12:00:00Z" },
  ])("filtra fuera de la respuesta una fila de otro tenant o eliminada", async filaNoAutorizada => {
    preparar({ tablas: { shipments: [filaNoAutorizada] } });
    expect(await leerDatosEnvio(id, contexto)).toEqual({ ok: false, error: "No pudimos actualizar los datos. Intenta de nuevo." });
  });

  it("usa la membresía activa del tenant y omite GPS y medidas de consulta y respuesta", async () => {
    const doble = preparar({ tablas: { user_tenants: [
      { ...membresia, tenant_id: "tenant-ajeno-ficticio" },
      { ...membresia, user_id: "otro-usuario" },
      { ...membresia, disabled_at: "2026-11-24T12:00:00Z" },
      { ...membresia, region: "cn" },
    ] } });
    h.carga.mockResolvedValue({ enContenedor: true });
    const resultado = await leerDatosEnvio(id, { nombresOcultos: true, enContenedor: true });
    expect(resultado).toEqual({
      ok: true, datos: {
        origin: fila.origin, destination: fila.destination, notes: fila.notes,
        vehicle_category: fila.vehicle_category, vehicle_model: fila.vehicle_model,
        status: fila.status, shipment_service: fila.shipment_service,
      },
    });
    expect(doble.selecciones.find(x => x.tabla === "shipments")?.columnas.sort()).toEqual(
      Object.keys((resultado as { datos: object }).datos).sort(),
    );
    expect(doble.escrituras).toEqual([]);
  });

  it.each(["región", "reserva", "membresía"] as const)("una revocación o contexto manipulado de %s falla antes de SELECT", async cambio => {
    const filas = cambio === "región" ? [{ ...membresia, region: "cn" }]
      : cambio === "membresía" ? [{ ...membresia, disabled_at: "2026-11-24T12:00:00Z" }] : [membresia];
    const doble = preparar({ tablas: { user_tenants: filas } });
    if (cambio === "reserva") h.carga.mockResolvedValue({ enContenedor: true });
    const resultado = await leerDatosEnvio(id, contexto);
    expect(resultado).toEqual({ ok: false, error: "Cambió el acceso o la carga del envío. Recarga la ficha para continuar." });
    expect(doble.lecturas).not.toContain("shipments");
  });

  it.each(["membresía", "carga", "SELECT"] as const)("con fallo de %s entrega un mensaje sin datos ni detalles", async fase => {
    const doble = preparar({ fallar: fase === "membresía" ? ["user_tenants"] : fase === "SELECT" ? ["shipments"] : [] });
    if (fase === "carga") h.carga.mockResolvedValue({ lecturaFallida: true, enContenedor: false });
    expect(await leerDatosEnvio(id, contexto)).toEqual({ ok: false, error: "No pudimos actualizar los datos. Intenta de nuevo." });
    if (fase !== "SELECT") expect(doble.lecturas).not.toContain("shipments");
  });

  it("rechaza un id o contexto malformado antes de abrir el cliente", async () => {
    expect(await leerDatosEnvio("id-no-válido", contexto)).toMatchObject({ ok: false });
    const manipulado = { nombresOcultos: "false", enContenedor: false };
    expect(await leerDatosEnvio(id, manipulado as unknown as typeof contexto)).toMatchObject({ ok: false });
    expect(h.cliente).not.toHaveBeenCalled();
  });
});
