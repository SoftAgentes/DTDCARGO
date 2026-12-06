/**
 * SDD-0719 · Todos los textos que ve el cliente en Soporte por casos, en un solo lugar.
 *
 * La palabra («caso», «ticket» o las dos) está pendiente de Sam (D-1 de la spec). Por eso
 * ningún componente escribe la palabra por su cuenta: sale de `CASO` y `CASOS`. Cambiarla
 * es cambiar esas dos constantes (las dos son masculinas, así que la concordancia no se
 * mueve) y, si Sam lo pide, quitar el «(tickets)» del aviso.
 *
 * El acuse que queda dentro del hilo NO vive aquí: lo escribe `portal_caso_crear` (0574)
 * con el número del caso. Cambiarlo es otra migración.
 */

const CASO = "caso";
const CASOS = "casos";
const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Días que el cliente tiene para reabrir un caso cerrado (S-9; la regla la aplica la base). */
export const DIAS_PARA_REABRIR = 7;

export const COPY = {
  palabra: { caso: CASO, casos: CASOS },

  entrada: {
    antetitulo: "Atención al cliente",
    titulo: "Soporte",
    avisoAntes: `Soporte funciona por ${CASOS} (tickets): cuéntanos el problema, adjunta las pruebas y te respondemos aquí. Si prefieres conversar, `,
    avisoEnlace: "escríbenos por WhatsApp",
    avisoDespues: ".",
    tituloLista: `Mis ${CASOS}`,
    crear: `Crear un ${CASO}`,
    vacioTitulo: `Todavía no tienes ${CASOS}`,
    vacioTexto: `Cuando algo no salga como esperabas con tu carga, crea un ${CASO}: le ponemos número y te respondemos aquí mismo.`,
    noSePudoLeer: `No pudimos cargar tus ${CASOS}. Recarga la página; si sigue igual, escríbenos por WhatsApp.`,
    ultimoMovimiento: "Último movimiento",
  },

  anteriores: {
    titulo: "Conversaciones anteriores",
    explicacion: `Este es el chat que tenías antes con nosotros. Ya no recibe mensajes: para escribirnos, crea un ${CASO}.`,
    tu: "Tú",
    equipo: "DTD Cargo",
  },

  nuevo: {
    volver: `Volver a mis ${CASOS}`,
    titulo: `Crear un ${CASO}`,
    loLeeUnaPersona: "Lo lee una persona de nuestro equipo.",
    tipo: "¿Sobre qué es?",
    tipoVacio: "Elige una opción…",
    tituloCampo: "Título",
    tituloAyuda: "En pocas palabras, de 3 a 120 caracteres. Por ejemplo: «Llegaron 2 cajas menos».",
    envio: "Envío",
    opcional: "(opcional)",
    envioVacio: "Sin envío específico",
    queEsto: "¿Qué pasó?",
    queEstoAyuda: "Cuéntanos qué pasó, cuándo y con cuál carga. Hasta 2.000 caracteres.",
    pruebas: "Pruebas: fotos, PDF o video",
    enviar: `Enviar ${CASO}`,
    enviando: "Enviando…",
    continuacion: (codigo: string) => `Continuación del ${CASO} ${codigo}: `,
    noSeConfirmo: `No pudimos confirmar si tu ${CASO} se registró. Lo que escribiste y tus archivos siguen aquí. Intenta de nuevo: no se registrará dos veces.`,
  },

  camposInvalidos: {
    tipo: "Elige sobre qué es.",
    tituloCorto: "El título lleva al menos 3 caracteres.",
    tituloLargo: "El título lleva hasta 120 caracteres.",
    descripcionVacia: "Cuéntanos qué pasó.",
    descripcionLarga: "La descripción lleva hasta 2.000 caracteres.",
    mensajeVacio: "Escribe tu respuesta o adjunta un archivo.",
    mensajeLargo: "El mensaje lleva hasta 4.000 caracteres.",
  },

  recibido: {
    titulo: `Recibimos tu ${CASO}`,
    esteEsTuNumero: `Este es tu número de ${CASO}`,
    queSigue: "Qué sigue",
    pasos: [
      "Nuestro equipo ya lo tiene.",
      `Te respondemos aquí mismo, en este ${CASO}, en horario de oficina.`,
      "Te avisamos cuando haya respuesta.",
    ],
    ver: `Ver mi ${CASO}`,
    volver: `Volver a mis ${CASOS}`,
    yaEstaba: `Este ${CASO} ya estaba registrado desde tu primer envío. Si cambiaste algo después, agrégalo como respuesta dentro del ${CASO}.`,
    archivosSinGuardar: `Tu ${CASO} quedó registrado, pero estos archivos no se guardaron. Puedes adjuntarlos de nuevo como respuesta dentro del ${CASO}:`,
  },

  detalle: {
    volver: `Volver a mis ${CASOS}`,
    avance: `Avance del ${CASO}`,
    pasos: ["Recibido", "En revisión", "Cerrado"],
    pasoActual: "paso actual",
    pasoCompleto: "completado",
    pasoPendiente: "pendiente",
    envio: "Envío",
    reclamo: (estado: string) => `Reclamo: ${estado.toLowerCase()}`,
    hilo: "Mensajes",
    tu: "Tú",
    equipo: "DTD Cargo",
    sinMensajes: "Todavía no hay mensajes en este caso.",
    responder: "Responder",
    respondiendo: "Enviando…",
    tuRespuesta: "Tu respuesta",
    adjuntar: "Adjuntar",
    respuestaYaEstaba: "Tu respuesta ya había llegado en tu primer envío.",
    noSeConfirmo: "No pudimos confirmar si tu respuesta llegó. Lo que escribiste y tus archivos siguen aquí. Intenta de nuevo: no se enviará dos veces.",
    cerradoReabre: (fecha: string) =>
      `Este ${CASO} está cerrado. Si necesitas algo más sobre este mismo tema, respóndenos hasta el ${fecha} y lo reabrimos.`,
    cerradoReabreSinFecha: `Este ${CASO} está cerrado. Si necesitas algo más sobre este mismo tema, respóndenos y lo reabrimos.`,
    cerradoFueraDePlazo: `Este ${CASO} se cerró hace más de ${DIAS_PARA_REABRIR} días y ya no recibe respuestas. Si el tema sigue pendiente, crea uno nuevo: lo dejamos enlazado con este.`,
    crearNuevo: `Crear un ${CASO} nuevo`,
    anterior: `Este ${CASO} es anterior al seguimiento por mensajes: aquí ves lo que nos contaste y su estado. Si necesitas algo más, crea uno nuevo.`,
    resolucion: "Resolución",
    archivoVencido: "Archivo vencido",
    archivoNoDisponible: "No se pudo abrir este archivo. Recarga la página.",
    abrirArchivo: (nombre: string) => `Abrir ${nombre}`,
    seReabrio: `Reabrimos tu ${CASO}.`,
  },

  estados: {
    recibido: "Recibido",
    en_revision: "En revisión",
    te_respondimos: "Te respondimos",
    cerrado: "Cerrado",
  },

  archivos: {
    elegir: "Agregar archivos",
    reglas: "Hasta 5 archivos por mensaje. Fotos y PDF de hasta 10 MB; un video de hasta 50 MB.",
    lista: "Archivos adjuntos",
    quitar: (nombre: string) => `Quitar ${nombre}`,
    reintentar: (nombre: string) => `Volver a subir ${nombre}`,
    reintentarCorto: "Reintentar",
    enCola: "En cola",
    subiendo: (porcentaje: number) => `Subiendo, ${porcentaje} %`,
    progreso: (nombre: string) => `Subida de ${nombre}`,
    listo: "Listo para enviar",
    fallo: "No se subió",
    rechazado: "No entró",
    esperaSubidas: "Espera a que terminen de subir tus archivos.",
    hayFallidos: "Hay archivos que no se subieron. Vuelve a subirlos o quítalos antes de enviar.",
    noEntraron: "Estos archivos no entraron y los quitamos. Revisa el motivo, cámbialos o envía sin ellos:",
    noSeGuardaron: "No pudimos guardar tus archivos y tu mensaje no se envió. Vuelve a adjuntarlos e intenta de nuevo.",
    anuncioListo: (nombre: string) => `${nombre}: listo para enviar.`,
    anuncioFallo: (nombre: string, motivo: string) => `${nombre}: ${motivo}`,
    motivos: {
      tipo: "ese tipo de archivo no se admite. Sirven fotos (JPG, PNG, WebP, HEIC), PDF y video (MP4, MOV, WebM).",
      peso_foto: "pesa más de 10 MB.",
      peso_video: "pesa más de 50 MB.",
      vacio: "el archivo está vacío.",
      demasiados: "un mensaje lleva hasta 5 archivos.",
      videos: "un mensaje lleva un solo video.",
      ilegible: "no pudimos leer la imagen; puede estar dañada.",
      pixeles: "la imagen es demasiado grande (más de 50 megapíxeles). Envía una foto normal del teléfono o una captura.",
      no_subido: "no terminó de subir. Adjúntalo de nuevo.",
      no_guardado: "no se pudo guardar. Adjúntalo de nuevo.",
      red: "se cortó la subida. Revisa tu conexión y vuelve a intentar.",
      permiso: "no pudimos preparar la subida. Intenta de nuevo.",
      pendientes: "tienes muchas subidas sin enviar. Envía o descarta las anteriores e intenta más tarde.",
    },
  },

  errores: {
    /** SC001: el interruptor se apagó mientras la pantalla estaba abierta. */
    apagado: `Soporte por ${CASOS} no está disponible en este momento. Recarga la página.`,
    /** SC002: el chat viejo ya no recibe mensajes. */
    porCasos: `Ahora Soporte funciona por ${CASOS}`,
    porCasosRecarga: `Ahora Soporte funciona por ${CASOS}. Recarga la página para crear el tuyo.`,
    /** SC003: se cerró hace más de 7 días. */
    fueraDePlazo: `Este ${CASO} se cerró hace más de ${DIAS_PARA_REABRIR} días y ya no recibe respuestas. Crea uno nuevo.`,
    /** SC004: no existe o no es de este cliente (la misma respuesta para los dos). */
    noEncontrado: `No encontramos ese ${CASO}.`,
    sesion: "Tu sesión no está habilitada como cliente del portal.",
    sinIntento: "No pudimos preparar el envío. Recarga la página e intenta de nuevo.",
    generico: `No pudimos enviar tu ${CASO}. Intenta de nuevo.`,
    genericoRespuesta: "No pudimos enviar tu respuesta. Intenta de nuevo.",
  },

  titulos: {
    nuevo: mayuscula(`${CASO} nuevo`),
    detalle: (codigo: string) => `${mayuscula(CASO)} ${codigo}`,
  },
} as const;

export type MotivoArchivo = keyof typeof COPY.archivos.motivos;

/** El motivo en palabras, para decirle al cliente por qué un archivo no entró. */
export function textoDelMotivo(motivo: MotivoArchivo): string {
  return COPY.archivos.motivos[motivo];
}
