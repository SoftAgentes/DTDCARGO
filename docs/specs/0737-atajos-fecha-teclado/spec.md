---
sdd: "0737"
title: "Atajos de fecha estilo QuickBooks Online en el campo de fecha del Studio"
status: in-progress
author: "Worker (Sam)"
created: 2026-12-22
updated: 2026-12-22
supersedes: null
superseded_by: null
related: ["0660", "0603", "0688", "0714"]
confidencialidad: interno
---

# SDD-0737 — Atajos de fecha estilo QuickBooks Online en el campo de fecha del Studio

> Se amplían los atajos del campo de fecha canónico del Studio (`<DateField>`,
> SDD-0660) para trabajar como en QuickBooks Online: `T`, `M`, `Y`, `H`, `L`,
> `+` / `-` y `Ctrl/Cmd` + flechas, en todos los campos que ya usan el
> componente y en los de facturación, tesorería y recepciones CN migrados acá.

## Investigación: QuickBooks Online

Se intentó verificar el comportamiento real de QuickBooks Online con búsqueda
web y lectura directa antes de implementar:

- `websearch` no estuvo disponible en esta sesión (el proveedor respondió
  HTTP 402, sin créditos).
- La ayuda oficial de QuickBooks Online
  (`quickbooks.intuit.com/learn-support/en-us/help-article/...`) devolvió 404
  en las URLs probadas o un desafío anti-bots; los buscadores alternos
  (DuckDuckGo, Bing, Google, Startpage, Brave, Qwant) bloquearon la consulta o
  no devolvieron resultados utilizables.
- Fuente interna verificada: [SDD-0660](../0660-estandar-de-fechas/spec.md)
  (2026-11-18) documenta que QuickBooks usa **Alt+↓** para abrir el calendario,
  **T** para hoy y **+ / −** para un día más o menos.
- El encargo de esta tarea fija el resto de las teclas que se implementan:
  **T** = hoy, **M** = primer día del mes, **Y** = primer día del año,
  **H** = último día del mes y **L** = último día del año.

**Límites de la verificación:** no se pudo confirmar con una fuente primaria si
QuickBooks Online tiene atajos de trimestre (inicio/fin) ni si usa exactamente
`Ctrl/Cmd` + flechas. No se inventan teclas de trimestre; `Ctrl/Cmd` + flechas
se implementa porque lo pide el encargo, con el mapeo documentado abajo. Cuando
haya acceso a la ayuda oficial, esta sección se completa con citas y se ajusta
lo que haga falta.

### Teclas implementadas

Las letras no distinguen mayúscula de minúscula. Todas las referencias a «hoy»
usan el día de negocio en **Caracas** (`fechaCaracas`, igual que el resto del
Studio), no UTC ni la zona del navegador. Los resultados se recortan a `min` y
`max` cuando el campo los declara.

| Tecla | Modo día (`date`) | Modo mes (`month`) |
|---|---|---|
| `T` | Hoy | Mes en curso |
| `M` | Primer día del mes en curso (`01`) | Mes en curso |
| `Y` | Primer día del año en curso (`01/01`) | Enero del año en curso (`01`) |
| `H` | Último día del mes en curso (28, 29, 30 o 31) | Mes en curso |
| `L` | Último día del año en curso (`31/12`) | Diciembre del año en curso (`12`) |
| `+` | Un día después | Un mes después |
| `-` / `−` | Un día antes | Un mes antes |
| `Ctrl/Cmd` + `←` | Un mes antes | Un mes antes |
| `Ctrl/Cmd` + `→` | Un mes después | Un mes después |
| `Ctrl/Cmd` + `↑` | Un año después | Un año después |
| `Ctrl/Cmd` + `↓` | Un año antes | Un año antes |
| `Alt` + `↓` | Abre el calendario (SDD-0660) | Abre el selector de mes |

Comportamiento fino:

- `+`, `-` y `Ctrl/Cmd` + flechas solo actúan sobre una **fecha válida**. Con
  el campo vacío, incompleto o inválido no cambian el valor y no producen una
  fecha (solo `T` pone hoy; `M`, `Y`, `H` y `L` también son presets directos).
- A medio escribir, `-` sigue siendo un separador (`18-11-2025` →
  `18/11/2025`); `+` y `Ctrl/Cmd` + flechas no pisan lo que se está escribiendo.
- `T`, `M`, `Y`, `H` y `L` reemplazan lo que haya en el campo (también una
  fecha incompleta o imposible), igual que un atajo de fecha completo.
- En modo mes no hay día: `T`, `M` y `H` apuntan al mes en curso; `Y` a enero y
  `L` a diciembre del año en curso.
- Las flechas sin `Ctrl/Cmd` siguen moviendo el cursor dentro del texto del
  campo; el calendario conserva su teclado WAI (`Date Picker Dialog`).

## Alcance

**Entra:**

1. Lógica pura en `lib/studio/util/date-mask.ts`: `shortcutIso(kind, mode, now)`
   y `stepIso(iso, mode, unit, amount)`.
2. `<DateField>` (`app/studio/_components/ui/DateField.tsx`): teclas `T`, `M`,
   `Y`, `H`, `L`, `+`, `-`, `Ctrl/Cmd` + flechas; descripción accesible
   (`aria-describedby` del formato) actualizada con los atajos; comentario de
   cabecera y documentación de `app/studio/CLAUDE.md`.
3. Migración de los campos nativos más usados que todavía faltaban, sin
   reescribir formularios:
   - Facturación: `InvoiceDrawer` (vencimiento) e `InvoiceDetailClient`
     (fecha del pago).
   - Tesorería: `BillDrawer` (fecha del pago, emisión y vencimiento de CxP).
   - Recepciones CN: `NewReceiptDrawer` (fecha de recepción, inicializada y
     reiniciada con el día de Caracas `todayIso`, no con UTC).
   - Los filtros de reportes (`ReportesTab`), Gastos (`GastosClient`) y
     Recepciones de compras (`ReceiveForm`) ya usaban `<DateField>` desde
     SDD-0660 y heredan los atajos sin tocar el formulario.
   - Se actualiza la lista congelada de `fechas-contract.test.ts` al bajar.
   - **Envío seguro:** los campos con acción sin `<form>` (`InvoiceDetailClient`
     y `BillDrawer`) escuchan `onValidityChange` y bloquean/validan la acción
     antes de enviar; los que viven en un `<form>` (`InvoiceDrawer`,
     `NewReceiptDrawer`, `NewBillDrawer`) validan con la validez nativa del
     campo (`checkValidity`/restricción del navegador) y no mandan una fecha a
     medio escribir ni una fecha distinta a la escrita.
4. Pruebas unitarias y de interacción de cada atajo, del formato local
   `dd/mm/aaaa`, de `min`/`max` y de la accesibilidad por teclado/lector.
5. Spec y handoff del Worker; índice de specs regenerado con `pnpm docs:index`.

**No entra:**

- Fecha y hora (`datetime-local`, tanda 3 de SDD-0660).
- Migrar el resto de los campos de la lista congelada (cada uno se migra en su
  tarea; el patrón queda listo con `<DateField>`).
- Portal del cliente, app móvil ni fórmulas públicas (frontera público ↔ ERP).
- Cambios de base de datos, migraciones, server actions o validadores: el ISO
  que viaja en el `<input type="hidden">` no cambia.

## Accesibilidad

- El campo sigue siendo un `<input type="text" inputmode="numeric">` con
  etiqueta (`label htmlFor` + `id`), atributo `aria-describedby` que suma la
  ayuda del formato con los atajos, `aria-invalid` y error con `role="alert"`.
- Las teclas de atajo llaman `preventDefault()` para no insertar letras ni
  disparar el scroll/atajo del navegador; el foco no se mueve.
- `Alt+↓` y el diálogo de calendario mantienen el patrón WAI y el retorno de
  foco al campo con `Escape`.
- En los campos migrados, una fecha a medio escribir o inválida anuncia el
  error del campo y deshabilita la acción (o bloquea el envío del formulario)
  hasta corregirla, para no mandar la última fecha válida del estado.
- La descripción accesible anuncia los atajos en texto (no depende del color ni
  del tooltip): «T hoy, M primer día del mes, Y primer día del año, H último día
  del mes, L último día del año; … Control o Comando más flecha…».

## Gobernanza

| Política | Clasificación | Evidencia |
|---|---|---|
| DAT-01 escribir y calendario = mismo valor; inválida no se corrige en silencio; borrar no equivale a hoy | cumplimiento | `DateField.test.tsx` y `date-mask.test.ts`; el texto inválido sigue escrito y bloquea el envío |
| A11Y-01 teclado, nombre accesible, descripción, error anunciado | cumplimiento | pruebas de atajos y `toHaveAccessibleDescription`; `Alt+↓` y calendario sin cambios |
| FRM-01 validación al salir/enviar, conservar lo escrito | cumplimiento | sin cambios en el ciclo de error; los campos migrados conservan ISO hacia la server action |
| CMP-01 componente existente (`DateField`, `proposed`) | cumplimiento | se amplía el componente canónico de fechas, no se crea un duplicado; registro en `docs/governance/components/date-field.json` |
| DAT-01 rangos/presets y timezone | no aplica | no se crea control de rango ni fecha con hora; «hoy» sigue siendo Caracas |
| Base de datos, RLS, permisos, facturación/pagos | no aplica | solo UI y lógica pura de fecha; no cambian montos, server actions ni migraciones |

## Validación

- Pruebas: `pnpm test app/studio/_components/ui/DateField.test.tsx
  lib/studio/util/date-mask.test.ts app/studio/_components/__tests__/fechas-contract.test.ts`
  y las pruebas de los formularios migrados.
- ESLint de los archivos tocados y `pnpm typecheck`.
- `pnpm docs:check` y `pnpm sdd:check`; índice regenerado con `pnpm docs:index`.
- No se ejecuta `pnpm verify` completo por indicación del encargo; el CI de la
  PR corre la vía que corresponda.

## Aceptación

1. En un `<DateField>` de día, `T` = hoy, `M` = primer día del mes, `Y` = primer
   día del año, `H` = último día del mes, `L` = último día del año, `+` / `-`
   = ±1 día y `Ctrl/Cmd` + flechas = ±1 mes o año, con `min`/`max` respetados;
   con el campo vacío o inválido, `+`/`-` y `Ctrl/Cmd` + flechas no cambian el
   valor.
2. En modo mes, `T`/`M`/`H` = mes en curso, `Y` = enero, `L` = diciembre; `+` /
   `-` y `Ctrl/Cmd` + flechas mueven mes o año.
3. El formato local `dd/mm/aaaa` y el ISO oculto siguen igual; los campos
   migrados de facturación, tesorería y recepciones CN usan `<DateField>` y la
   lista congelada de `fechas-contract.test.ts` baja sin quedar desactualizada.
4. La descripción accesible anuncia los atajos y las pruebas de teclado,
   formato y accesibilidad pasan; ESLint, `tsc`, `docs:check` y `sdd:check`
   pasan.
5. La PR queda abierta a `main` sin fusionar ni publicar; la revisión
   independiente la lanza el Director.
