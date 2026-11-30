# Corrección del destino del banco Tracking

- Owner/sesión: c91bddfe-d895-4db1-8c11-7518a8b935a1; tarea task_291efe3b7f37.
- Rama: SoftAgentes/0688-tracking-directorio-banco; base a49fd3a89d61f3bb201fa1ee94ec2ce703f6a2d4.
- Worktree: C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/0688-tracking-directorio-banco.
- Objetivo original: preservar destino explícito y generar destino escribible nuevo por corrida automática, incluso sin LOCALAPPDATA o con cadena vacía.
- Alcance: fixture, comentario de .env.example y este handoff/adenda; sin UI, RBAC, contrato ni exclusiones.
- SDD: banco auxiliar de Tracking existente; sin cambio de producto.
- Permisos: commit local, sin push/PR/merge/deploy. Dependencias mediante enlace temporal autorizado por Dirección, comprobando bytes y raíz real.
- Estado: lista para revisión; cesión del Buscador recibida y controles terminados.
- Completado: mkdtemp en tmpdir para destino automático; destino explícito absoluto, comprobación de escritura y ruta impresa; documentación de variable.
- Validación: PASÓ Node focal (1/1), incluido discoverHarnessTests; PASÓ contrato existente env-example-contract (1/1) con Vitest threads, un worker, sin caché; PASÓ generador real (antes/candidato) en tres corridas explícita/automática/vacía, todas sin LOCALAPPDATA; PASÓ guard y diff --check. NO EJECUTADO verify general por alcance, ni navegador/servicios reales.
- Commits: commit que contiene este documento; unidad local de harness, sin publicación.
- Pendientes de esta tarea: revisión e integración por Dirección mediante rama del censo.
- Fuera de alcance detectado: ninguno.
- Impacto documental: comentario de configuración y este handoff; no requiere cambio de políticas o UI.
- Handoff al Director: integración mediante rama del censo después de completar controles.

## Adenda de evidencia 2026-11-28

Recibo y logs: `C:/Users/AKXGEN~1/AppData/Local/Temp/tracking-control-291efe3b-s0U7qb/recibo.json`.
Script de control propio: `C:/Users/AKX generator/AppData/Local/Temp/tracking-control-291efe3b.mjs`.
Raíz real igual a cwd comprobada; dependencia real `C:/Users/AKX generator/Desktop/Developer/DTDCARGO/node_modules`, enlace temporal propio retirado y proveedor conservado.
Package SHA256 `f0a32dcf804db8a85c3ce0b65f07d29c723f8fb52597b59d93cc5a67051d9532`; lock SHA256 `9123d03cbccc1510dd78c6347b98c0c93f35a68be131d9d8dc84bd7bf44e4d9d`, ambos cotejados por bytes.
Dos destinos automáticos distintos: `tracking-edicion-producto-pHUdju` y `tracking-edicion-producto-EhouZG`, bajo Temp; explícito en carpeta `explicito` del expediente propio.
Las tres corridas produjeron idénticos hashes: antes HTML `b353ace13e9d48c5eadc8e8dcd30af538dd5612c00b4df0cecfcd19c2c8cf7d0`, candidato HTML `6660bac877b89f496f4d5d30e2cd74dbccf67e1647044413cfe555857c6a4313`.
Manifiestos con `serverInputs: 0` y hash HTML validado; el primer juego permaneció intacto tras cada corrida. No se abrió ni escribió el expediente histórico.
Advertencia no bloqueante de Vite: futura configuración native no admite ESM en config TS cargada como CommonJS; contrato terminó verde.
Conocimiento nuevo queda en este handoff; no se modifica dtd-cerebro por la exclusión de recursos externos del encargo.
