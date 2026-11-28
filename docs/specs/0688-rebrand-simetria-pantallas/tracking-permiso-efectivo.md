# SDD-0688 · recuperación del permiso efectivo en Tracking

Base exacta: `a49fd3a89d61f3bb201fa1ee94ec2ce703f6a2d4`.
Task `task_996f7c3b35a7`, dispatch `ctx_4d4a3eca9a0a`.

La página resolvía Datos, Plan y Grupo solo por rol, mientras sus acciones y el lector aplican el permiso efectivo. Este corte usa una sola resolución de `moduleEditGate` sobre el cliente de sesión y transmite su booleano a esos tres consumidores. Conserva las otras capacidades, comentarios, privacidad regional y acciones.

La capacidad independiente `correct_shipment_measures` alimenta tanto el botón de Carga como la ayuda del editor de Datos. El botón requiere esa capacidad; la ayuda requiere además modo edición y embarque en contenedor. Peso y volumen del contenedor continúan como lectura en este editor, incluso cuando la capacidad especial está ausente.

Allowlist exacta:
- `app/studio/(app)/tracking/[id]/page.tsx`
- `app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel.tsx`
- `app/studio/(app)/tracking/[id]/__tests__/permiso-ficha-page.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/tracking-permiso-efectivo.md`
- `.agents/handoffs/task_996f7c3b35a7.md`

No cambia los contratos de lectura inicial, Editar por sección, foco, revocación, borrador ni estado posterior a guardar. Regresión: composición devuelta por la página real, paneles reales, guard y lectores reales; DB y escrituras ficticias. Casos de rol restringido, concesión vigente/vencida, soporte, pertenencia inactiva y precedencia de concesión. Las pruebas de foco vigentes se conservan.

Gobernanza focal: A11Y-01 y FRM-01 conservados sin nuevos controles; BTN-01 conserva capacidad y acción existentes. Sin nuevos componentes, persistencia, PII ni cambios de privacidad. Evidencia ejecutable y límites en el handoff; no cierra globalmente SDD-0688. Verify canónico del compuesto se ejecuta por separado por Dirección.
