# SDD-0688: adenda de foco en Tracking

Tarea task_d211a6787035. Base exacta 1c1cafa19869fefc553f509b06a50da142a5ab9f. Complementa tracking-edicion-desde-main.md sin sustituir su corte ni el de Rutas. Candidata local pendiente de relectura independiente.

El error bloqueante de relectura recibe foco en Aviso al aparecer (ref, tabIndex -1 y efecto); reintentar conserva el borrador y no acredita una segunda escritura. AccessReadingBoundary permanece montado al cambiar la key del editor: getSnapshotBeforeUpdate captura si el foco estaba dentro antes del desmontaje y componentDidUpdate lo lleva al grupo de lectura vigente solo en ese caso. Anuncia el cambio mediante aria-live polite y limpia el anuncio al recuperar edici?n. No conserva el editor, borrador ni respuestas del montaje anterior. La captura previa al desmontaje es necesaria: el seguimiento de eventos pas? jsdom pero fall? en navegador real de Orca, por lo que se descart?.

Allowlist exacta: los dos paneles ShipmentDataPanel.tsx y ShipmentPlanPanel.tsx; su colaborador local AccessReadingBoundary.tsx; __tests__/shipment-edicion-explicita.test.tsx; scripts/fixtures/tracking-edicion-producto.tsx y tracking-edicion-producto-build.mjs; esta adenda y .agents/handoffs/task_d211a6787035.md. El fixture usa import real de tailwindcss/preflight.css, compatible con tipos de Next; el builder admite TRACKING_EVIDENCE_DIR para preservar recibos ajenos.

Cumplimiento focal A11Y-01, ERR-01 y FRM-01: foco del error, destino de lectura, anuncio y borrador/reintento. No aplica PRG-01. Sin cambios del lector, acciones, permisos de servidor, doble guardado ni patr?n aprobado. La captura DOM no acredita lector de pantalla ni revocaci?n transaccional de DB.

Evidencia y l?mites en el handoff. No se modifica el estado global del SDD ni se autoriza publicaci?n.
