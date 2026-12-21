# SDD-0719 · Recuperación de adjuntos del portal

## OBJETIVO ORIGINAL

Evitar pérdidas de archivos por respuesta perdida o confirmación concurrente en la #871. Worker worker-0719-c-robustez-20261216, árbol DTD-worktrees/0719-c-robustez-20261216 y base 5952a0df8. Solo código, pruebas, especificación y handoff de la capa C.

## COMPLETADO

- La recuperación del alta exige vínculo activo por tenant, mensaje, ruta y origen portal. Un resultado incierto conserva el archivo y el intento para volver a consultar.
- La acción no elimina objetos definitivos ni mensajes de cuerpo vacío. Así evita borrar por cascada archivos que ya confirmó otro envío. La limpieza de reservas y objetos huérfanos corresponde a la purga de 24 h de la 0576.
- El historial filtra las reservas vacías después de tomar el cursor del tramo. Conserva los avisos de error de lectura. El reintento reutiliza el mensaje.
- SDD-0719 §4.3 actualizada. Cumplimiento MP-01 y ERR-01 en la conservación del borrador y la incertidumbre. Sin nuevos permisos, datos, SQL ni controles de interfaz.

## VALIDACIÓN

- Antes del cambio fallaron las nueve regresiones nuevas en tres archivos. Incluyen pérdida de respuesta, lectura fallida, carrera con borrado en cascada, colisión incompatible y cursor.
- Tras la primera corrección pasaron 364 pruebas de 15 archivos. Los contratos de borrado inmediato y restauración desde un estado local se sustituyeron por verificaciones de conservación, reintento y presentación segura.
- Después se acotaron las lecturas previas a archivos activos del portal, se validó la carpeta del mensaje y se distinguieron los registros recuperados de los nuevos. Se añadieron tres casos sobre reintento de metadatos incompatibles y recuperación al crear el caso. Pasaron 129 pruebas en los cinco archivos focales finales de acciones, historial, lecturas y subida, con dos workers. Son mediciones superpuestas.
- Pasaron ESLint focal, documentación, componentes, gobernanza, numeración y diff. El cierre de tipos y la suite completa del candidato se verifican por separado. No se ejecutó verify completo local. Depósito y persistencia sintéticos, sin servicios reales.

### Relectura del intento

La segunda corrección parte de 3a8aaa894. El Worker volvió a reclamar la rama antes de editar.
Una consulta fallida del mensaje o de sus adjuntos mantiene el intento. La relectura posterior
a la RPC debe coincidir en hilo y mensaje antes de registrar archivos o completar el texto.
Si se pierde la respuesta del texto completado, la acción conserva el intento sin escribir un
mensaje alternativo. La segunda lista de revisión, la cabecera y la descarga distinguen un
fallo de transporte de un archivo rechazado.

Las 12 regresiones nuevas fallaron sobre la primera corrección. Pasaron después 141 pruebas
en cinco archivos con dos workers, tipos focales, ESLint focal, documentación, gobernanza,
componentes y diff. Los tipos se comprobaron con una configuración externa que extiende la
del proyecto y carga las declaraciones de Next y el setup de Vitest. No se midió el cierre
global de la nueva cabeza en local.

## COMMITS

3a8aaa894 y el commit de relectura que contiene este documento.

## PR / BRANCH

Rama local codex/0719-c-robustez-20261216 para revisión de la #871. Sin publicación en este encargo.

## PENDIENTES DE ESTA TAREA

Revisión independiente y CI de la versión final. Mantener el interruptor apagado hasta validar el puente y su purga.

## FUERA DE ALCANCE DETECTADO

La RPC de la 0574 puede haber reabierto el caso y marcado el hilo sin leer antes de fallar el registro. La reserva ya no se revierte con datos potencialmente obsoletos. En D comprobar que la purga y un reintento tardío se serializan y que el contador final es correcto.

## HANDOFF AL DIRECTOR

Revisar y propagar C a D, sin reintroducir los auxiliares de borrado. Validar por separado la 0576 y la activación. Sin cambios de despliegue ni de base de datos.
