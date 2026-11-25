# Banco de acceso público — SDD-0686 fase 4

Base d31753859. Preparación local, sin autenticación, servicios ni envíos. Solo se migra la superficie pública de acceso; el Portal autenticado, Studio y móvil quedan fuera.

`crear.cjs --build-only` compila un banco pequeño con los componentes reales y CSS/Tailwind de este checkout. Las dependencias se resuelven desde el propio checkout; una alternativa requiere `--deps-root` explícito y el mismo lockfile. No instala, no arranca Next y no copia .env. Sin el flag sirve exclusivamente en 127.0.0.1:8782; cualquier nueva ejecución de servidor o navegador requiere turno coordinado. `verificar.cjs` es la matriz focal de navegador; el resultado de la ejecución autorizada figura abajo.

Estado inicial normal en `/?state=normal`; cambia a `error`, `enlace`, `crear_portal`, `sin_portal`, `sin_comprobar` o `sin_cuenta` para que la acción de memoria devuelva ese resultado al enviar el formulario. `surface=code` monta el marco puro y el botón reales del código; `surface=unavailable` monta el fragmento no disponible. Los export adicionales de fragmentos solo existen en el bundle del arnés, nunca en el producto. Ninguna página servidor ni acción real se ejecuta.

Los botones de pausa/resolución permiten observar Enviando/Pidiendo/Abriendo sin temporizadores ni correo real. Todos los pedidos quedan exclusivamente en `window.__CALLS__`, con demo@example.invalid. Los enlaces externos se bloquean en la matriz; WhatsApp solo se inspecciona como atributo. Nunca pulsarlo manualmente ni enviar desde el banco.

Inventario antes: vino en foco/input; WhatsApp, otro correo y reenviar; eyebrow de acceso, iconos de las opciones y beneficios; borde del aviso; glow, rótulo y bullets del lateral; pictograma de resultado. Después: acción/foco azul, lectura tinta, aviso warning, lectura clara y decoración navy, pictograma neutral. Logo/wordmark y rótulo DTD Cargo del marco /entrar/[code] conservan identidad. Botón del código ya usa azul global; solo se actualiza su comentario visual.

El panel pasa al token **existente** `--glass-bg-strong` para que texto/enlaces no dependan del extremo demasiado transparente de glass normal sobre navy. Se preservan blur, estructura y demás medidas. Se quita atenuación de texto en espera conservando disabled/aria-disabled, el freno al clic, copy y estados. Las medidas de contraste efectivo y muestras visuales se registran abajo; no se infiere aprobación por los valores nominales de tokens.

Rutas examinadas sin editar: /entrar mantiene prefills/avisos/noindex/redirects; /entrar/[code] conserva lectura en GET y consumo solo en POST; /portal/(auth)/registro es redirección con est, callback es handler sin UI. Los contratos de privacidad y autenticación no forman parte del cambio visual ni del banco.

Fuentes públicas: Archivo para lectura y Archivo Black para títulos/logo, según layout raíz. No montar .portal-sys ni cargar Nunito/Sora desde el Portal; esta puerta pública los excluye por diseño. La matriz verifica las familias computadas.

## Resultado del turno concedido el 2026-11-25

**Implementado y validado localmente**, sin push ni despliegue. La mención de pendientes anterior describe la preparación previa; este apartado es el corte vigente. El recurso se entregó directamente a F12 (`ctx_9c2756024169`, aviso `msg_e9808e979348`) tras cerrar tests, Chromium, pestaña Orca y servidor Node 19628; puerto 8782 verificado libre. No quedan ejecuciones pendientes de este banco.

### Inventario final

| Archivo / uso | Antes | Después / clasificación |
|---|---|---|
| EntrarForm: correo | Borde/foco vino, velo de foco vino | `accion`; acción y foco azul |
| WhatsApp de ayuda, otro correo, reenviar | Texto wine-text / hover wine-deep | accion-text / accion-hover; los enlaces conservan subrayado, href y relación externa |
| Rótulo «Acceso de cliente», iconos y bullets del formulario | Vino | Tinta; lectura y ayuda, no identidad ni peligro |
| Aviso superior | Borde vino | status-warning; aviso, copy intacto |
| Rótulo y bullets laterales | wine-soft | hero-ink fijo claro sobre navy; lectura |
| Glow lateral | Vino decorativo | Navy tonal existente, `--on-warning` |
| Pictograma del resultado | Vino claro y blanco | Tinta/papel, neutral y no interactivo |
| Panel glass | Glass normal con extremo translúcido débil | Glass fuerte existente; mismo blur y geometría, sostiene contraste de acción y lectura sobre navy |
| «Crear mi cuenta» secundario | Relleno blanco fijo con ink que se volvía crema en oscuro | Mismo botón/destino; tinta navy fija `--on-warning`, contraste observado 16,49:1 en ambos temas |
| Botones/correo en espera | Opacidad sobre texto y relleno | Se conserva la paleta íntegra; disabled/aria-disabled/aria-busy y bloqueo de reenvío intactos |
| Logo y wordmark BrandMark | Identidad | Conservados |
| /entrar/[code] | Botón primario ya azul; comentario viejo sobre vino | Solo comentario actualizado; marco «DTD Cargo · Portal del cliente» mantiene wine-text de identidad |

Conteo textual reproducido sobre d31753859 y candidato: **EntrarForm 18 → 0 menciones de `wine`**; EntrarButton **1 → 0** (era comentario); page de [code] **1 → 1**, identidad conservada. Son menciones, no 18 controles. app/portal/(auth) no tiene UI que cambiar.

### Pruebas y predicados

- **84/84** pruebas focales, 3 archivos, un worker, exit 0: `rebrand-acceso-0686`, `entrar-dos-filas` y `entrar-no-promete-envio`. Corrida final después de la última corrección visual. Recibo externo `vitest-final.log`.
- **6 recorridos completos** (320/390/1280 × claro/oscuro): formulario normal, input y foco real mediante Tab/Shift+Tab, espera detenida por callback, resultado y foco de heading, reenvío bloqueado sin doble pedido, contador, edición con correo conservado y error. **8 resultados adicionales** (crear_portal, sin_portal, sin_comprobar, sin_cuenta en ambos temas); **4 superficies** del código/no disponible en ambos temas.
- `fontFamily(input)` contiene ArchivoBank, alias que apunta al archivo Archivo local real; heading usa ArchivoBlackBank. No contiene Nunito. El logo carga el mismo BrandMark y sus imágenes locales.
- Reenvío mantiene `aria-disabled=true`, `aria-busy=true` y sigue enfocado; Enter durante espera no añade pedidos a `__CALLS__`. El contador llega a «2 enlaces» tras resolver. El input recupera `demo@example.invalid` al editar y después de un error. No se añadió ningún ID ni destino.
- La matriz registra únicamente origen **127.0.0.1:8782**, cero errores de página y ninguna petición a correo, auth ni WhatsApp. Se inspeccionaron href/target/rel; no se abrieron esos destinos.
- Comparación AST de ambos componentes contra d31753859, retirando únicamente atributos JSX `className`/`style` y comentarios: **idéntica**. Prueba estática adicional de conservación de copy, ramas, acciones, IDs y demás atributos; no demuestra backend ni SSR.
- ESLint focal **exit 0**, sintaxis de ambos scripts, docs:check, governance:check, components:check y diff --check **PASÓ**. No se ejecutaron instalación, build Next, typecheck global ni verify; el encargo programó focal y banco, y el cierre global corresponde al tren del Director.

### Contraste sobre fondo renderizado

Valores mínimos observados entre las seis combinaciones, con el CSS real compilado. El instrumento conserva layout, relleno, transparencia, blur y gradientes; oculta temporalmente glifos/caret/selección solo para obtener el fondo subyacente en tres puntos interiores del elemento. Usa el color computado del texto o borde y luminancia sRGB. No es una búsqueda exhaustiva de todos los píxeles de la pantalla ni certifica el resto de textos heredados.

| Elemento | Menor ratio observado |
|---|---:|
| Borde azul del foco del correo contra el input | **6,32:1** |
| Primaria del formulario | **7,00:1** |
| «Crear mi cuenta» secundario | **16,49:1** |
| Error | **5,42:1** |
| WhatsApp de ayuda | **6,43:1** |
| Reenvío en espera | **7,73:1** |
| Acción en los demás resultados | **5,91:1** |
| Primaria del código/no disponible | **7,00:1** |

En espera se mantiene el significado mediante texto y estados accesibles, sin atenuar el par que sostiene el contraste. La jerarquía y el layout son los mismos. /ui-check y revisión React del diff: sin nuevos hooks, consultas, estado ni componentes de producto; marca pública Archivo, iconos/estructura existentes y contraste de controles cambiados comprobados. Cumplimiento acotado de BD-076 y A11Y-01/VIS-01, sin afirmar conformidad total.

### Evidencia y límites

Todo queda en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_62bba84d9552/`: `runtime.json`, `vitest-final.log`, `manifest.json`, capturas `${tema}-${ancho}-normal/error/espera/reenviar.png`, resultados por tema y superficies `code/unavailable`. Se abrieron e inspeccionaron capturas representativas; el banco normal también se observó en Orca. `recibo-final.json` vincula la cabeza final con las huellas de producto y estos recibos.

El primer banco falló por `process.env` sin sustituir; se corrigió solo el arnés con entorno vacío. El foco inicialmente muestreaba la selección del input; se excluyó esa selección de la captura del fondo, sin cambiar producto. El recorrido de crear_portal se ajustó a su enlace existente, sin inventar una primaria; un error de codificación en el selector sintético se corrigió antes del recibo final. Esos intentos no cuentan como cobertura aprobada.

No se ejecutó la página de servidor que consulta un código real ni el flujo de auth/backend: el marco y el fragmento no disponible se exportan solo en memoria al compilar el banco. El caso válido usa saludo Demo y código sintético con callback de memoria. No se probó un proveedor de correo, sesión, cuenta autenticada, lector de pantalla ni robots reales. `/portal/(auth)/registro`, callback, acciones y páginas de servidor conservan bytes de la base. No se amplió la tarea a Studio/móvil ni al Portal autenticado.

## Ajuste posterior de QA sobre producto aprobado 55422cb6c

El Director aprobó el delta de producto y pidió únicamente portabilidad y custodia del banco. `banco.cjs` centraliza opciones, resolución y validación; ningún archivo del runtime público cambió en este ajuste.

Desde la raíz del checkout, con dependencias instaladas mediante `pnpm install --frozen-lockfile`:

```powershell
# Compilar sin servidor; imprime el directorio temporal único de la salida.
node docs/design/entrar-0686/crear.cjs --build-only
# O elegir una salida nueva y vacía; nunca usar el directorio del recibo anterior.
node docs/design/entrar-0686/crear.cjs --build-only --out C:/evidencia/entrar-nueva
# Solo resolver y cargar paquetes del verificador, sin lanzar Chromium ni escribir pruebas.
node docs/design/entrar-0686/verificar.cjs --resolve-only
# Alternativa explícita: checkout con package.json, lock y node_modules compatibles.
node docs/design/entrar-0686/verificar.cjs --resolve-only --deps-root C:/checkouts/dependencias-compatibles
```

`--deps-root` también se admite en `crear.cjs`. No hay búsqueda de un hermano por nombre, ruta `.pnpm/esbuild@...` fija ni variable de entorno adicional. La resolución normal de Node parte del package.json elegido; cada paquete debe quedar dentro de su node_modules físico, impidiendo fallback a instalaciones superiores. En esta PC el node_modules propio sigue siendo la junction preexistente al hermano: se informa `dependencyRealRoot`, no se afirma una instalación física nueva ni se modifica esa junction.

Se exige igualdad SHA256 entre el lock del producto, el lock de la raíz elegida y `node_modules/.pnpm/lock.yaml`; se contrasta la versión de cada dependencia directa contra el importer, cada paquete contra las entradas del lock y el enlace tsx→esbuild contra su snapshot. Se usa tsx para resolver su dependencia esbuild, sin fijar una versión en el código. El formato admitido es pnpm lock v9. El manifest registra versiones, rutas físicas, hashes de package.json, entradas de producto, CSS/fuentes y artefactos. Esto verifica correspondencia del lock y versiones, no audita la integridad de todos los archivos instalados.

La salida por defecto usa un directorio único del temporal del sistema. `--out` de creación exige directorio inexistente o vacío. Para el futuro turno autorizado de navegador, ejecutar `crear.cjs --out <directorio-nuevo>` sin build-only y luego `verificar.cjs --out <ese-directorio>`; el segundo valida las huellas del manifest antes de lanzar Chromium, exige --out y rechaza una carpeta con capturas o runtime previos. El servidor conserva 127.0.0.1:8782 y el verificador conserva la regla deny de toda petición fuera de ese origen. `--resolve-only` no requiere servidor, salida ni binario Chromium disponible; no evalúa esa regla en una red real.

### Comprobación liviana de este ajuste

PASÓ build-only con resolución propia: 846 candidatos. PASARON 11 comprobaciones de opciones, dos salidas temporales distintas, rechazo de salida ocupada, lock incompatible, resolución normal y alternativa explícita con paquetes iguales; más sintaxis de los tres scripts y diff --check. Versiones efectivas: tsx 4.23.15; esbuild 0.28.1; Tailwind/postcss/node/oxide 4.3.5; React/React DOM 19.3.1; Playwright 1.65.1; sharp 0.35.5. Lock SHA256 `faa9df387bd3c3af6f7fde015edeecd5927d32927b53448b286676af120b174d`.

Salida nueva de esta comprobación: `C:/Users/AKX generator/AppData/Local/Temp/dtd-entrar-0686-XbIDLi`, con `manifest.json`, `comparacion.json` y `resolucion-qa.json`. Se preservó el directorio original del recibo de producto.

| Artefacto | SHA256 anterior y nuevo, idénticos |
|---|---|
| bundle.js | `d16e7555dd45ed5887af6c453c6939fdb11e708295e959e9d8b7b31458a0ca25` |
| style.css | `629041be83a95020ffc7381c6c25c2d955a18fc9e37d364d58e275acaeb85abe` |
| index.html | `1ff3d2831ee7df9aa04674d4e0427cf3cb3f726b50beb4163233d236a0fad42b` |

Los ocho inputs del manifest, incluidas las dos fuentes servidas localmente, coinciden con los blobs de 55422cb6c. EntrarForm, EntrarButton y globals.css también coinciden con las huellas del recibo anterior; este no había registrado huellas separadas de fuentes, por eso estas se reconstruyen desde los blobs aprobados y las mismas rutas del banco. El CSS generado es idéntico, incluidas sus declaraciones @font-face y alias; el bundle tampoco presenta diferencia. Solo cambia el manifest del banco, ampliado con trazabilidad. Los nuevos scripts de QA no forman parte del bundle servido.

NO EJECUTADO en este ajuste: Chromium, servidor HTTP, suite de 84, verify, tipos y build Next. Las 144 muestras y los seis/ocho/cuatro recorridos siguen atribuidos exclusivamente al recibo anterior; no se afirman como pruebas nuevas. No se tomó otro turno ni se tocaron runtime, autenticación, backend o envíos.
