/**
 * lib/money.ts · El formato de plata del sistema. Fachada del formateador único.
 *
 * Historia: antes de 2026-08-11 había 21 definiciones propias de `fmtUsd`
 * repartidas por `app/` y `lib/`, con 13 comportamientos distintos. Ese día se
 * unificaron aquí en `$1,234.50` (en-US).
 *
 * Decisión de Sam (2026-11-20, SDD-0687), que sustituye la de 2026-08-11:
 *   - Todo el sistema muestra las cifras con punto de miles y coma decimal:
 *     `$1.234,50` (decisión 1 A: símbolo `$` delante, no `USD`).
 *   - El negativo lleva el signo delante del símbolo: `-$1.234,50`.
 *   - Un número no válido (`NaN`, infinito, sin dato) se ve «—», no `$0,00`
 *     (decisión 8 A).
 *   - Los KPI compactos: `$1,2K` · `$1,25M` (decisión 7 A).
 *   - La tasa de cambio, con 4 decimales fijos: `36,5000` (decisión 5 A).
 *   - El mismo formato en todos los idiomas del ERP (decisión 3 A).
 *   Las decisiones 3, 5, 7 y 8 van con la propuesta A por defecto; Sam puede
 *   cambiarlas antes de publicar (enmienda §15 de la spec).
 *
 * La implementación vive en `lib/shared/cifras.ts`, junto al analizador de lo
 * que se teclea, porque la importan la web pública, el Portal, el Studio y el
 * móvil. Este archivo la reexporta para no tocar de un golpe sus importadores.
 *
 * ⚠️ Lo que se guarda o viaja entre sistemas (base de datos, API, CSV) sigue
 * siendo número de máquina (`1234.50`). Estos formateadores son solo para lo
 * que lee una persona; nunca los uses para escribir un archivo.
 */

export {
  SIN_DATO,
  fmtAmount,
  fmtMedida,
  fmtMonto,
  fmtNumero,
  fmtNumeroCompacto,
  fmtTasa,
  fmtUsd,
  fmtUsdCompact,
  type CifraEntrada,
  type OpcionesFormato,
  type OpcionesMonto,
} from "@/lib/shared/cifras";
