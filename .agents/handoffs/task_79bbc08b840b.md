# task_79bbc08b840b — cuenta de Clientes legible (SDD-0688)

## OBJETIVO ORIGINAL
Resolver el reflujo de la cuenta sin recortar cifras, alterar formato, permisos, cálculo ni backend; discriminar el exceso normal adicional. Base exacta `4d02c4e107a997ff13343eac6a56a2d00f6cfb59`, rama `SoftAgentes/f9-clientes-cuenta-cifras-0688`, worktree del mismo nombre bajo `C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/`. Owner/sesión `0ff5ba70-3be2-4ae6-8c81-60523e3b9c4e`. Claim y guard con owner adquiridos antes de editar; turno serial local concedido en dispatch ctx_086d0e746786. Preflight sin procesos coincidentes de pruebas/headless y aproximadamente 7,2 GiB libres.

## COMPLETADO
Adaptación exclusiva de ClientAccountHeader: grilla con mínimo limitado al ancho disponible y CSS module local para sus tarjetas. Cada tarjeta constituye un contenedor; la fuente tiene como techo el tamaño de densidad, se adapta al ancho útil mediante 13cqi y conserva un piso de 1rem. La cifra ancha pasa a dos líneas, moneda y número completo; valores extraordinarios pueden continuar sin desaparecer dígitos. Conserva Sora, tinta, tabular-nums, formato real, precisión, etiquetas y orden. No se cambia KpiCard ni sus consumidores predeterminados. Los avisos quedan excluidos de la adaptación tipográfica.

Allowlist y aceptación declaradas en adenda propia de SDD-0688. Cuatro archivos exclusivos: componente, CSS module, spec y este handoff. SDD-0558 conserva su contrato y estado; SDD-0688 permanece proposed, sin cierre global.

## VALIDACIÓN
PASÓ: compilación focal esbuild, globals reales con PostCSS/Tailwind, fuentes locales y ruta directa importada `clientes/[markbox]/page.tsx` con su layout y StudioAppLayout. Comparación base/candidato de 72 estados: 320/641/1280 × normal/compact/ultra × ok multimoneda ancho/al día/sin permiso/error. Los datos nacen del doble de getClientAccountState; el componente ejecuta formatInvoiceAmount real. No hay inyección de texto de aceptación. Monedas ficticias USD/VES/EUR, monto ancho, fecha y 27 embarques; sin permiso no aparece dinero. Rangos de texto comparados con todos los ancestros de overflow hidden/clip/auto/scroll; ninguna cifra principal de la candidata se recorta horizontalmente. Se conservan DOM, medidas de cajas/client/scroll, rangos, fuentes y capturas. Sin datos reales ni conexiones externas.

Documento/scroll efectivo a320, base → candidato: normal 341/21 → 341/21; compacta 328/8 → 320/0; ultra 322/2 → 320/0. A641 y1280, documento igual al viewport y scroll global0 en ambas versiones. Normal: cifra ancha base x97→316,84375; candidata x97→258,953125, dentro de su tarjeta x76→288. Moneda se lee completa en su línea. Compacta y ultra conservan su tamaño de densidad. Las pestañas mantienen overflow local independiente del documento.

PASÓ: tres recorridos con Shipping Mark válido de40 caracteres, uno por densidad a320: Enter abre editor, Cambiar Shipping Mark, Tab, Escape cierra, sin scroll horizontal interno; copia con fallo, valor manual exacto, reintento y confirmación Copiado. Pestañas Configuración y Resumen operativas con doble reactivo de useSearchParams. No se cambia editor ni navegación de producto.

PASÓ: 50 pruebas existentes (ClientAccountHeader, client-account, ClientDetailClient.estado-de-cuenta), más21 de ficha-pestanas. Vitest informó 3/3 y1/1 archivos y todas las pruebas verdes, sin skips; el wrapper PowerShell devolvió1 por la advertencia de Vite sobre configLoader native/ESM, conservada en logs. No se atribuye ese exit al producto. PASÓ: tsc --noEmit --incremental false (exit0), ESLint focal (sin salida), docs:check, sdd:check (choques históricos declarados), governance:check, components:check y diff --check. NO EJECUTADO: verify integral, Next build, SQL, producción, zoom real200%; no se reclama esa cobertura.

Instrumentación: se corrigieron selectores del contraste reversible (getByRole deja de encontrar un enlace oculto), codificación de texto de scripts y doble de navegación (el anterior no notificaba history.replaceState). Un primer ajuste del doble sombreó history con la variable del fixture; se corrigió a window.history. Los intentos fallidos no acreditan aceptación. La corrida final y sus hashes son el recibo; el banco no equivale a autenticación/SSR/despliegue Next completo. Se tomó prestado node_modules mediante junction propio, sin instalación ni copia de secretos; se retira al cierre.

UI-CHECK inline según `.claude/commands/ui-check.md`: OK focal, sin hallazgos nuevos de marca; KpiCard canónica, fuentes/tinta y estados conservados, cifras completas verificadas visualmente. Hallazgo alto externo: enlace de asesor desborda en normal, identificado abajo. No se promueve componente ni excepción normativa; la continuación de cifras responde al encargo explícito y evita nowrap que las recortaría.

## F9 / RECIBO
Antes91 firmas/93 ocurrencias; después93/95. Altas exclusivas de min-width:0: `f9fa32118ffea651c9dced79` en tarjetas y `3976b642b354b8981b26381f` en wrapper de avisos, una ocurrencia cada una. Ninguna baja ni crédito oficial; créditos0, obligaciones2. Ensayo63 y30 pendientes permanece referencia sin modificación o activación de catálogo. Detalle por firma en f9.json.

Evidencia externa: `LOCALAPPDATA/DTD-rebrand-evidencia/task_79bbc08b840b/`: base.html, candidato.html, entry.tsx, build.mjs, css.mjs, medir.mjs, interacciones.mjs, inputs.json, medidas-base-candidato.json, medidas-candidato.json, interacciones.json, capturas normal320, f9.json, logs, fuentes y hashes.json. Base construida antes de editar producto; candidato construido con fuentes físicas actuales. Reproducción desde este worktree con proveedor existente `../rebrand-qa-gate-reparado`, lock idéntico verificado por build.mjs. No copiar bundles al repo público.

## COMMITS / PR / BRANCH
Commit selectivo local comunicado en recibo de cierre; sin PR/push/merge/publicación. Guard con owner se revalida antes de commit; claim se libera después de terminar la escritura. Worktree y rama se conservan.

## PENDIENTES DE ESTA TAREA
Revisión del Director de la entrega local. No resta implementación focal de cuenta; la página completa normal continúa con el defecto externo acreditado. Sin aceptación global F9 ni release.

## FUERA DE ALCANCE DETECTADO
`ClientDetailContent.tsx`, enlace «Asignar asesor en Configuración» del panel Asesor: caja x97→340,984375, ancho243,984375 a320 normal. Contraste reversible sobre la candidata: documento341/scroll21 → ocultar solo enlace320/0 → restaurar341/21. En base, ocultar solo enlace deja336/16 por la tarjeta260 que empieza en76: hay dos contribuciones distintas. No se corrige este panel ni se atribuye toda la página a la grilla. Los botones de pestañas fuera de su viewport local no constituyen exceso global.

Repo privado dtd-cerebro: pull --ff-only rechazado por divergencia, sin reconciliar historia ajena. Nota de aprendizaje local en buzón; sin push por restricción del encargo. Cierre no depende de resolver esa divergencia.

## HANDOFF AL DIRECTOR
Revisar hashes y las medidas finales, conservar el crédito F9 en0 y tratar el panel de asesor como encargo separado. Impacto documental cubierto por adenda y handoff; sin nuevos contratos contables, permisos ni backend. Banco, contextos y Chromium cerrados en finally; recibo externo de cierre registra commit y release del claim.
