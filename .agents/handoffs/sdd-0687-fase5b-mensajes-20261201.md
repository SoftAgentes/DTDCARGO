# Handoff · SDD-0687 fase 5b — mensajes que salen del sistema y CSV

- Owner: Worker (subagente del Director), sesión `worker-0687-fase5b`.
- Rama: `SoftAgentes/0687-fase5b-mensajes`, base `origin/SoftAgentes/0687-fase4-cierre` (`50ffff167`, PR #851 sin fusionar).
- Spec: `docs/specs/0687-rebrand-cifras-formato-ve/spec.md` §17 «Fase 5b» (allowlist exacta allí).
- Decisión de Sam, 2026-12-01: «Todo a 1.234,50 (Recomendado)» (correos, WhatsApp, recordatorios; CSV con número puro = decisión 9 A) y «Sí, confirmo la A».
- Permisos: push de la rama y PR a main (depende de #851). Sin merge ni publicación. Carril con revisión previa (toca correos e integraciones).

## Completado

- Correos: variables de «Factura emitida» (`fmtAmount`, `fmtTasa`; `NaN` → «—»), `invoice_overdue` del recordatorio de cobranza, correo del estimado (`cbm`, `total_usd`), vista previa de plantillas. Plantillas en la base y migraciones sin tocar.
- WhatsApp: desglose del estimado (`buildQuoteBreakdown`, volumen con `fmtMedida`), cotizador de fletes de la web (solo `lib/shared/cifras`).
- Avisos al equipo (correo + Telegram): estimado web, packing list del proveedor. Brief del CEO sin LLM (y el prompt pide el formato). Mensaje del presupuesto de agentes. Invitación de referidos.
- Nota del embarque convertido desde un estimado (texto para personas).
- Auditoría CSV/Excel: ninguno escribe cifras con miles; comentario vencido de `comercial-csv.ts` corregido. Prueba de §6 nueva (`csv-numero-de-maquina.test.ts`, 11 constructores, lector RFC 4180 propio). Mutante (formatear números de `rowsToCsv` con es-VE) → 3 rojos; restaurado.
- Contrato de salida: bajan 7 archivos → 23 archivos, 28 `enUS`, 13 `dolar`.
- Encargo adicional del Director: `lib/public/estimado-web.ts` no tiene cifras (une cuerpo + nota + código); el cuerpo con cifras lo arma `components/CalculadoraForm.tsx` (fase 6, sigue en el contrato 1/5).

## Validación

- Vitest enfocado (contrato de salida, `kpi-cifra-en-tinta-contract`, `lib/studio/export`, mailing, cotizador, cobranzas, `lib/studio/__tests__`, referidos, cotizador de fletes, agentes): 215 archivos, 4026 pasaron; 2 rojos en `oficina-paso3b.test.ts` por tiempo bajo carga, que al correr solo pasa 23/23. PASÓ.
- ESLint sobre los 19 archivos tocados: PASÓ (exit 0).
- tsc, docs:check, sdd:check: ver resultado en el cierre de la PR.
- `pnpm verify`: NO EJECUTADO (por encargo).

## Impacto documental

- Spec §17 «Fase 5b» (decisión, tabla de mensajes, auditoría CSV, contrato, allowlist). La subsección «Fase 5a» es de otro Worker en la misma §17: si la rama de la 5a también crea el encabezado `## 17`, al integrar queda uno solo.

## Pendientes de esta tarea

- Cuando #851 entre a main: merge de origin/main en esta rama y repetir contrato + pruebas enfocadas.
- Conflicto previsible con la 5a en `cifras-salida-contract.test.ts` (lista y cuenta total) y en §17 de la spec: se resuelve sumando las dos bajas.

## Fuera de alcance detectado

- `app/studio/(app)/cn/actions.ts:583`: nota de la recepción al facturar sola con `$${amountUsd.toFixed(2)}`; texto para personas, se puede cambiar en otra tarea (su prueba `auto-invoice-caracas-event.test.ts` fija `$10.25`).
- `lib/studio/destination-change.ts`: no cambiar; `parseChangeNote` la vuelve a leer.
- `lib/studio/accounting/libro-control.ts:767` `avisoDelDiario` usa `toLocaleString("es-VE")` (no agrupa 4 cifras): pantalla, no CSV.
- `components/CotizadorFletes.tsx:206` muestra `USD 1738` en pantalla; el WhatsApp ya dice `US$1.738` (fase 6).
- `lib/studio/renditions/rendition-csv.ts` reexporta `fmtAmount` y nadie lo importa desde ahí.
- El PDF del estimado cambia su volumen a `3,4 m³` vía `buildQuoteBreakdown` (aviso para el Worker de PDF).
