/*
 * DIGISAM — configuración.
 * Es el único archivo que normalmente hay que tocar al desplegar.
 */
window.DIGISAM_CONFIG = {
  // Enlace del test "Memory" que se abre desde la pantalla de bienvenida (pestaña nueva).
  // Déjalo vacío ("") para que el botón pase directamente a la pantalla del código.
  MEMORY_TEST_URL: "",

  // Qué hacer con las respuestas al pulsar "Finalizar":
  //   "download" -> descarga un archivo en el dispositivo (no necesita servidor)
  //   "post"     -> envía un JSON a SUBMIT_URL (REDCap, servidor propio, Power Automate...)
  //   "both"     -> las dos cosas
  RESULTS_MODE: "download",

  // Formato del archivo descargado: "csv" (una fila por participante) o "json" (con textos de cada respuesta)
  DOWNLOAD_FORMAT: "csv",

  // Dirección que recibe el JSON si RESULTS_MODE es "post" o "both". Debe ser https y aceptar CORS.
  SUBMIT_URL: "",

  // Guardar el progreso en el navegador para poder continuar si se recarga la página.
  // Se borra al finalizar.
  AUTOSAVE: true,
};
