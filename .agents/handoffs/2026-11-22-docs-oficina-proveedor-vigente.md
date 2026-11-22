# Handoff · Docs: la Oficina usa Anthropic (corrección de la revisión de madrugada de la #762)

**Pedido (Dir_DTD):** corregir dos frases vencidas y las menciones de GLM/DeepSeek como proveedor vigente de la Oficina.
Dato vigente (D, informe de Ofi_Hermes al DG, 2026-11-21 22:11Z): `claude-sonnet-5-5 → claude-haiku-5-5` vía Anthropic;
OpenAI, tercer nivel propuesto (0703). Rama `claude/docs-oficina-proveedor-vigente`, desde `origin/main` en `27d8b46d9`. Solo documentos.

## Cambios
- 0626 spec :239 y 0703 spec :173 (las dos frases vencidas).
- `docs/runbooks/oficina-cable.md` :44 y §10 (:329-331): el Paso 3a queda como historia, con nota fechada.
- 0638 :81 y :120; 0637 `privacidad.md` :143 y `spec.md` :245 y :441; 0654 :341: nota fechada que corrige el **hecho**.

## Para Sam (no tocado)
La **decisión** de la 0637 (D-1: la Oficina no sirve de respaldo de Faro mientras use proveedores chinos) y la 0654 (D-8:
Faro del cliente nunca pasa por la Oficina) se apoyaba en ese hecho, que cambió. Si Sam quiere reabrir esas decisiones, es suyo.

## Comprobaciones
`pnpm docs:check` PASÓ (684 specs); `pnpm sdd:check` PASÓ. Pruebas de producto: NO EJECUTADO (solo documentos).
