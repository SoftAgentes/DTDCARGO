import { expect, it } from "vitest";
import { baseFalsa, depositoFalso, TENANT_A } from "./dobles";
import { cursorDelHilo, mensajesDelHilo, MENSAJES_POR_PAGINA } from "../base";
import { leerHiloDelCaso } from "../lecturas";
const de = { tenantId: TENANT_A, hiloId: "h1" };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function preparar(n: number) {
    const b = baseFalsa();
    for (let i = n; i > 0; i--)
        b.filas("conversation_messages").push({ id: id(i), tenant_id: TENANT_A, conversation_id: "h1", direction: "out", body: `Respuesta ${i}`, sent_at: "2026-12-01T12:00:00.123456Z" });
    return b;
}
it.each([0, 1, 49, 50, 51, 500, 501, 1051])("recorre %i mensajes empatados sin huecos ni duplicados", async (n) => {
    const b = preparar(n);
    const ids: string[] = [];
    let antes;
    for (;;) {
        const r = await mensajesDelHilo(b.admin, { ...de, antes });
        expect(r).not.toBeNull();
        expect(r!.length).toBeLessThanOrEqual(51);
        const visibles = r!.slice(-MENSAJES_POR_PAGINA);
        ids.unshift(...visibles.map(m => m.id));
        if (r!.length <= 50)
            break;
        antes = { enviadoEn: visibles[0].enviadoEn, id: visibles[0].id };
    }
    expect(ids).toEqual(Array.from({ length: n }, (_, i) => id(i + 1)));
});
it("recarga incluye respuesta nueva y conserva cursor del historial", async () => {
    const b = preparar(501);
    const r = (await mensajesDelHilo(b.admin, de))!;
    const antes = { enviadoEn: r[1].enviadoEn, id: r[1].id };
    const vieja = await mensajesDelHilo(b.admin, { ...de, antes });
    b.filas("conversation_messages").push({ ...b.filas("conversation_messages")[0], id: id(502), body: "Nueva respuesta" });
    expect((await mensajesDelHilo(b.admin, de))!.at(-1)?.id).toBe(id(502));
    expect(await mensajesDelHilo(b.admin, { ...de, antes })).toEqual(vieja);
});
it("error de metadatos conserva mensaje solo archivo y mixto, sin firmar; recuperación devuelve archivo", async () => {
    const b = preparar(2);
    b.filas("conversation_messages")[0].body = "";
    const deposito = depositoFalso();
    let falla = true;
    const fallo = { select: () => fallo, eq: () => fallo, in: () => fallo, order: async () => ({ data: null, error: { code: "XX000" } }) };
    const admin = { ...b.admin, from: (t: string) => falla && t === "conversation_message_attachments" ? fallo : b.admin.from(t) } as typeof b.admin;
    const ruta = `${TENANT_A}/h1/${id(2)}/prueba.pdf`;
    b.filas("conversation_message_attachments").push({ id: "a", message_id: id(2), tenant_id: TENANT_A, storage_path: ruta, file_name: "prueba.pdf", content_type: "application/pdf", kind: "documento", size_bytes: 4 });
    deposito.objetos.set(ruta, { bytes: new Uint8Array(4), tipo: "application/pdf" });
    const r = await leerHiloDelCaso(admin, deposito, de);
    expect(r).toHaveLength(2);
    expect(r!.every(m => m.archivosNoDisponibles && m.archivos.length === 0)).toBe(true);
    expect(deposito.lecturas.flatMap(l => l.rutas)).toEqual([]);
    falla = false;
    const recuperado = await leerHiloDelCaso(admin, deposito, de);
    expect(recuperado!.find(m => m.id === id(2))?.archivos[0].url).toContain("deposito.sintetico");
});
it("error de mensajes es recuperable sin inventar hilo vacío", async () => {
    const b = preparar(1);
    const fallo = { select: () => fallo, eq: () => fallo, order: () => fallo, limit: async () => ({ data: null, error: { code: "XX000" } }) };
    expect(await leerHiloDelCaso({ ...b.admin, from: () => fallo } as unknown as typeof b.admin, depositoFalso(), de)).toBeNull();
    expect(await leerHiloDelCaso(b.admin, depositoFalso(), de)).toHaveLength(1);
});
it("cursor externo rechaza inyección y conserva microsegundos", () => {
    expect(cursorDelHilo("2026-12-01T12:00:00.123456Z", id(1))?.enviadoEn).toContain("123456");
    expect(cursorDelHilo("2026-12-01T12:00:00Z,id.eq.x", id(1))).toBeUndefined();
    expect(cursorDelHilo("2026-12-01T12:00:00Z", "x)")).toBeUndefined();
});
it("el mensaje 501 de solo archivo se lee en recientes y una recarga incluye la siguiente respuesta", async () => {
    const b = preparar(501);
    const d = depositoFalso();
    const mensaje = b.filas("conversation_messages").find(m => m.id === id(501))!;
    mensaje.body = "";
    const ruta = `${TENANT_A}/h1/${id(501)}/ultimo.pdf`;
    b.filas("conversation_message_attachments").push({ id: "ultimo", tenant_id: TENANT_A, message_id: id(501), storage_path: ruta, file_name: "ultimo.pdf", content_type: "application/pdf", kind: "documento", size_bytes: 4 });
    d.objetos.set(ruta, { bytes: new Uint8Array(4), tipo: "application/pdf" });
    const r = await leerHiloDelCaso(b.admin, d, de);
    expect(r!.at(-1)?.archivos[0]?.nombre).toBe("ultimo.pdf");
    b.filas("conversation_messages").push({ ...mensaje, id: id(502), body: "Respuesta nueva", sent_at: "2026-12-02T12:00:00.000001Z" });
    expect((await leerHiloDelCaso(b.admin, d, de))!.at(-1)?.cuerpo).toBe("Respuesta nueva");
});
