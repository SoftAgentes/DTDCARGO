# Banco del acceso publico - SDD-0686 fase 4

Reconstruccion local desde main `89f2694dcbdb6b3fdc7acec9a01ec06da1839a3e`. Las dos fuentes iniciales coinciden con los blobs aprobados de 70fa36e25 y 3e6519a0; identidad y transicion final en `identidad-main.json`. No se modifican rutas, copy, validacion, estados, payloads ni acciones/paginas servidor. El banco usa callbacks de memoria, demo@example.invalid y codigo sintetico; bloquea peticiones fuera de 127.0.0.1:8782. No autentica ni envia correo.

## Evidencia nueva, 2026-11-28

Recibos externos: `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_44535bb1797d/`. La evidencia historica solo conserva las identidades expresas; sus capturas y resultados no se atribuyen a esta reconstruccion. globals.css, package.json y lock cambiaron y exigieron nueva medicion.

- Sintaxis de scripts, resolucion contra lock actual, 84/84 pruebas en tres archivos y matriz de navegador: PASARON. Se repitieron pruebas y matriz sobre el parche final: seis recorridos (320/390/1280, claro/oscuro), ocho resultados y cuatro superficies code/unavailable. Incluyen foco, espera, bloqueo del reenvio, contador, correo conservado y errores.
- Comparacion AST final con la base, eliminando solo className/style y comentarios: identica en ambos componentes (`ast-final.json`). No prueba backend ni SSR.
- Inspeccion visual detecto un defecto omitido por la matriz anterior: en oscuro, h2.text-white, p.text-white/75 y li.text-white/85 consumian --color-white, que globals remapea a #16264a. El rotulo con --hero-ink se leia correctamente. Direccion autorizo corregir solo las tres clases que fallaban, usando --color-on-accent y las transparencias previas; no cambia el rotulo, geometria, flujo ni foco.
- `medir-panel.cjs` distingue la base (15 fallos entre 36 observaciones) de la candidata (36/36, cero fallos). Registra color computado, alfa, umbral, peor fondo bajo cada texto y peor fondo de todos los pixeles interiores del panel, excluyendo 16px del contorno redondeado. Capturas normales y de fondo efectivo por tema/ancho, con manifiesto y SHA de producto. Minimos candidatos: rotulo/titulo 12,07:1; parrafo 7,54:1; beneficios 9,22:1. Umbral 3:1 para grande y 4,5:1 para ordinario. Capturas representativas abiertas e inspeccionadas.
- lint focal final, docs, governance, components y sdd: PASARON. El estado del build queda en checks-final.json y en el handoff.
- `verify` sobre e8fe26f07: harness 392 verdes y 5 omitidas; lint y tipos pasaron; frontera RSC paso. Se interrumpio durante suite global tras observar un fallo en solo-superadmin-crea-admin.migration.test.ts (22381ms frente a limite 20s). Sin diagnostico causal ni atribucion a Acceso. Procesos propios detenidos y registrados. No es verify verde del parche final. Exclusiones expresas: SQL, E2E y Edge; ledger sin credenciales. Ver verify-corte.json y verify.log. No se repite la suite global.

## Trazabilidad y limites

El banco recupera el QA corregido de 70fa36e25. Exige locks propio/elegido/instalado identicos, versiones del importer y tsx -> esbuild congelado. Registra entradas transitivas fisicas del bundle (metafile), entradas CSS via onDependency, fuentes y artefactos con SHA256. Excluye las entradas virtuales de esbuild; conserva su inventario en bundleInputs. Verificador coteja entradas, artefactos, versiones y hashes package.json; esto no audita todos los bytes instalados. Solo se compila la cascada con candidatos del banco focal, sin certificar toda la generacion Next.

La primera ampliacion del manifiesto intento leer <define:process.env> como archivo: se corrigio el filtro y se construyo una salida nueva. El primer selector del medidor coincidia con tres h2: se acoto por nombre al lateral y se ejecuto nuevamente. Esos intentos no cuentan como prueba verde.

## Reproducir con turno

```powershell
node docs/design/entrar-0686/verificar.cjs --resolve-only
node docs/design/entrar-0686/crear.cjs --out C:/evidencia/entrar-nueva
node docs/design/entrar-0686/verificar.cjs --out C:/evidencia/entrar-nueva
# Cerrar servidor anterior antes del medidor, que sirve los artefactos y se cierra solo:
node docs/design/entrar-0686/medir-panel.cjs C:/evidencia/entrar-nueva pass
```

`--build-only` compila sin servidor; `--deps-root` admite solo raiz explicita compatible. Las salidas exigen carpeta nueva/vacia, y el verificador no sobrescribe capturas previas. El medidor permite medir artefactos previos contra su propio manifiesto, sin afirmar identidad con fuentes actuales. Limites: banco CSR sintetico, sin auth/SSR, correo, cuentas reales ni lector de pantalla. Sin push de producto, PR, deploy ni cambios de Back.
