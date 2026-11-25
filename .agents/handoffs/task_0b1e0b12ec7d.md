# task_0b1e0b12ec7d · Diseño de conciliación F9

## OBJETIVO ORIGINAL

Hacer revisable la reparación del gate de higiene de la composición322488230, sin editar producto, pruebas, analizador ni baseline. Base aislada `4d98144b74b162bdbcd567c210d2bf0f2c235e30`, reparación CRM aprobada previamente por Dirección. Este encargo no reabre su revisión ni ejecuta otra tanda.

Owner/sesión: `b56d38bb-b014-407d-9e63-d3922830fd68`. Task `task_0b1e0b12ec7d`; Dispatch `ctx_59e961281389`. Worktree Orca `rebrand-higiene-diseno-conciliacion`, rama `SoftAgentes/rebrand-higiene-diseno-conciliacion`; guard y claim propios antes de escritura. Allowlist efectiva del diagnóstico:solo este handoff; propuesta, tablas, fuentes copiadas y hashes externos. SDD-0688 F9 conserva su estado y apéndices íntegros.

## COMPLETADO

Propuesta externa en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_0b1e0b12ec7d/propuesta-higiene.md`. Incluye allowlist futura exacta de siete rutas, esquema aditivo con débitos/créditos por instancia, cuotas funcionales individuales, controles negativos y puertas de validación. No constituye permiso de implementación ni aceptación de excepciones.

`97-identidades.md/json/csv` documenta97 firmas,100 ocurrencias y99 incrementos en25 rutas:48 firmas cero/porcentaje,27 de geometría (28 ocurrencias) y22 pendientes (24 ocurrencias,23 incrementos). Cada identidad conserva contexto/propiedad/valor/cantidad, propósito por fuente, localizadores, commit y referencia/límite runtime. Los localizadores son búsqueda léxica sobre fuentes fijas; no se ejecutó el analizador ni se produjo inventario nuevo.

`34-candidatas.md/json`, `hunks-34.md`, `testigos-base.json` y `consumo-bajas.md/json` permiten revisar31 movimientos propuestos con32 aristas por instancia, sin consumir una baja dos veces. Son propuestas sin aprobación. Las otras tres candidatas minWidth0 de Embarques son restricciones nuevas; la única baja del span Servicio se asigna solo al td Servicio. Data margin14 usa únicamente título y notas de capacidad6; quedan4 bajas sin consumir. Plan state.error usa1 de2; state.ok no se consume. Los slots son cupos contables, no ordinales AST: la identidad depende del testigo semántico/hunk. Cualquier testigo no aceptado queda ambiguo y sin crédito.

`22-pendientes.md` distingue20 firmas trasladadas (21 ocurrencias de deuda previa), el margin-1 de srOnly como patrón funcional que requiere revisión individual y el padding8×18 nuevo de GlobalSearch. Este último pasa de1 a2 usos, incremento1 real; el footer previo no paga el wrapper de error. Se propone tokenizar solo el wrapper con `var(--s-2) var(--s-4)`, cambio explícito8×18→8×16/12/10 por densidad, pendiente de revisión visual. No se presenta como equivalencia exacta ni se introduce un token ficticio de18.

Se preservan las7646 firmas del baseline schema2 y su SHA256 `a2460d2c0e1c2621504dbc7ffcf98c0c042e62475d5c09e605a704e66e96f567`. El esquema propuesto conserva deuda, exige propietario/cantidad exactos, debita origen e invalida manifiestos obsoletos; no filtra clases globalmente. Tras los32 incrementos movidos propuestos quedarían67:43 cero/porcentaje,22 ocurrencias de geometría,srOnly1 ypadding1; el movimiento se solapa con las clasificaciones, no se suma a ellas.

## VALIDACIÓN

PASÓ, solo lectura/procesamiento documental:

-25/25 blobs de rutas afectadas idénticos al verify322; `fuentes-identidad.json` conserva IDs Git y hashes de copias. Tres insumos principales coinciden con su manifiesto SHA256 histórico;14 hunks se conservaron completos.
-Integridad de tablas97/34/31/32; cantidades y capacidades sin doble consumo, sin localizadores vacíos ni listas vacías de hunks. `integridad-tablas.json`; no es una prueba del scanner.
-Lectura y hash de24 referencias históricas de runtime/logs. `runtime-identidad-fuentes.json` contiene125 referencias de hashes de fuentes (con repeticiones antes/después y fixtures),72 iguales raw y72 al blob Git; no son125 pruebas ni fuentes únicas. Diferencias y falta de aserción individual permanecen visibles. F12 CSS, Academia/Pila, Migas CSS y CopiarCodigo tienen coincidencia de fuente explícita en las tablas. No se extrapola esa identidad al resto de dependencias ni a cada medida.
-F9, VIS-01 v1.1, VIS-02 v1.0, A11Y-01 y tokens vigentes cotejados en lectura, con fuentes/hashes. La mención histórica del gate manual no retira el rojo descubierto por verify322. Geometría funcional sigue por revisar; no se desarma accesibilidad para satisfacer el scanner.

NO EJECUTADO por alcance expreso:analizador/scanner, suites, tipos, lint, validadores de gobernanza, instalaciones, build, verify, navegador, runtime, servicios o DB. El primer transformador documental intentó parsear un log como JSON y falló; se corrigió el selector a archivos.json y se conserva el intento en la propuesta. No corresponde a fallo de producto o banco ejecutado.

Los bancos históricos distinguen Next real con datos/shell/gates ficticios (F12) de montaje React real con adaptadores (otros). CopiarCodigo tiene30 observaciones del autor; factura/contenedor son composición focal. Proveedor/GlobalSearch son pruebas jsdom de recuperación, no medidas visuales. Las geometrías/srOnly no quedan aprobadas por valor/clase ni por un título de banco. No se observó GUI en esta tarea.

## COMMITS

Commit documental selectivo de este handoff sobre4d98144b7. SHA exacto y hashes del paquete externo en `recibo-final.json` y `SHA256.json`, generados al cierre; el recibo final queda fuera del commit para evitar autorreferencia. Producto/tests/scanner/baseline/spec/lock/config conservan sus blobs originales. `git diff --check` y estado final se registran al cerrar.

## PR / BRANCH

Solo rama local `SoftAgentes/rebrand-higiene-diseno-conciliacion`. Sin push, PR, integración, main o publicación. El candidato previo se conserva intacto. No se crearon dependencias, cachés ni enlaces node_modules en el hijo.

## PENDIENTES DE ESTA TAREA

Ninguna implementación autorizada ni prueba pendiente dentro del diagnóstico. Relectura técnica independiente de la propuesta y de cada correspondencia antes de abrir el encargo de reparación. Todas las aprobaciones de movimientos/excepciones permanecen ausentes; este documento entrega diseño revisable, no un gate verde.

## FUERA DE ALCANCE DETECTADO

El rojo de higiene del verify322 sigue vigente. Los demás rojos y límites de esa corrida no se reejecutan ni extrapolan desde este análisis. Evidencias sin hash compatible o sin aserción individual no se sustituyen con inferencia; las futuras puertas quedan explícitas. No se altera certificado/inventario90/65/13/18 ni se crea un baseline nuevo.

El pull --ff-only de dtd-cerebro rechazó ramas divergentes; se leyó índice y página local de pruebas sin rebasar historia ajena. Las lecciones de multiplicidad/falsos verdes ya constan en esa página; no se agrega regla nueva ni se publica nota desde este encargo sin push.

## HANDOFF AL DIRECTOR

Revisar primero `propuesta-higiene.md`, luego `34-candidatas.md`/`consumo-bajas.md` y la tabla97. El paquete conserva fuentes, hunks y referencias históricas con hashes. Las decisiones técnicas son conciliación/identidad/capacidad y adopción de tokens existentes; una nueva dirección visual o desviación BRAND-CHECK podría requerir decisión de Sam según política, no cada reset/movimiento rutinario.

Claim liberado después del último commit y comprobación de estado. No se inició navegador, servidor, suite ni proceso persistente; todas las operaciones Git y transformaciones documentales terminaron. Se conserva worktree/rama. Revisión técnica pendiente, sin promoción o cierre general de SDD.
