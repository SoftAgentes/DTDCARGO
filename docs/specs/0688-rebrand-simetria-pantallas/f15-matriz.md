# F15 · matriz de recuperación

Inventario base: limites-60d2.json del Director, SHA 60d2a7a14925731f7df15b242b6d98fda4b8ceb1. Once page.tsx llaman notFound directamente; diez dentro de (app), práctica fuera. El inventario por carpetas no acredita selección de límites.

| Caso | Contrato | Evidencia necesaria |
|---|---|---|
| Recurso ausente / oculto | mismo mensaje genérico, mismo enlace interno, sin identificadores ni datos | HTTP 404 y DOM con pieza local; no distinguir existencia |
| URL desconocida | notFound conserva su excepción y salida interna | comparar cuatro límites y catch-all; prioridad de rutas válidas |
| Sin sesión / sin membresía | conservar redirecciones y no montar contenido protegido | fixture con guards sintéticos; guards productivos solo leídos |
| Error de página | error.tsx del grupo conserva Reintentar | HTTP 500 y boundary actual; no confundir con 404 |
| Fallo del layout (app) | límite padre seguro con Reintentar e inicio | error.tsx dentro del mismo grupo no cubre ese layout |
| Fallo del propio layout Studio/root | fuera del límite nuevo | no prometer cobertura global ni modificar root |
| Práctica fuera de (app) | límite de Studio | diferencia con límite solo (app) |
| Clientes/Embarques interceptado | lista permanece y cierre recupera filtros del historial | límites y ClientDetailPanel reales; disparador sintético sin negocio |
| Ficha directa / nueva pestaña | redirección de página real hacia ruta completa y salida sin back | páginas de redirect reales con guard adaptado, destino sintético |
| Página pública inexistente | 404 público intacto | archivo real sin diff; root público del banco es sintético |
| notFound tras iniciar stream | preservar señal Next/noindex, no convertir en resultado normal | separar status HTTP del resultado semántico; medir ambos |

La fixture copia páginas reales de redirección Clientes/Embarques y usa límites/panel reales de los slots. Los listados, shell, sesión/membresía, consulta del detalle y disparadores de ausencia/error son sintéticos. No accede a Supabase ni copia env. Las ramas de negocio de los slots no son ejercitadas ni se atribuye su cobertura.

Comparación Next: sin límites, solo Studio, solo (app), ambos y ambos con catch-all exterior. Sin catch-all la URL no registrada llega al 404 raíz; solo (app) no cubre práctica. La solución usa ambos límites y catch-all dentro de (app), para conservar también el guard de ese grupo. Se registran snapshots completos con URL esperada y texto esperado después de navegar; el texto dentro de Flight o la respuesta incremental de goto no equivale al DOM visible. Las primeras corridas en caliente y del arnés se conservan como diagnóstico.

Contrato ejecutable: seis casos node:test. Incluye lanzar la excepción 404 de Next real, detectar mutante que devuelve null, detectar mutante /studio → /entrar y SSR con props hostiles que la pieza no muestra. No reemplaza comprobación de routing Next ni lectura con lector de pantalla.

Sin cambios de permisos, cálculos ni respuestas exitosas artificiales. Sin publicación. Release y verify global quedan fuera de esta validación focal.
