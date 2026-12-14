# DIGISAM · IDIBAPS

Versión web de la aplicación DIGISAM (antes en Power Apps, solo en el servidor interno). Es una web estática, sin servidor ni base de datos: HTML, CSS y JavaScript puro, sin dependencias. Se publica tal cual en GitHub Pages.

Proyecto PI23/00954, financiado por el Instituto de Salud Carlos III (ISCIII) y cofinanciado por la Unión Europea.

## Acceso

La app pide una contraseña al abrirse. La contraseña cambia cada 15 días (el cambio es a las 00:00, hora de Madrid; el primer periodo empezó el 14/12/2026).

- Los textos de la app y de los cuestionarios están **cifrados** (AES-256-GCM) en `js/content.enc.js`: sin la contraseña vigente no se pueden leer, ni siquiera mirando el código fuente.
- La contraseña de un periodo no abre la app en ningún otro periodo.
- Una vez dentro, la app sigue abierta en esa pestaña del navegador aunque se recargue. Al cerrar la pestaña, vuelve a pedir la contraseña.
- Las mayúsculas, los espacios y los guiones no importan al escribirla.
- La versión actual funciona hasta el 17/12/2028. Antes de esa fecha hay que generar una versión nueva.

## Estructura

```
index.html            página única
css/styles.css        estilos
js/config.js          ← configuración de despliegue (enlace Memory, envío de resultados)
js/content.enc.js     textos y cuestionarios, cifrados (se generan aparte; no editar)
js/app.js             motor de la app
assets/               mascota, cromos, logos y tipografía (alojada aquí, sin Google Fonts)
```

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube el contenido de esta carpeta (*Add file → Upload files*, o con git).
2. *Settings → Pages → Build and deployment → Source: Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. En uno o dos minutos la app estará en `https://USUARIO.github.io/NOMBRE-REPO/`.

## Configuración (`js/config.js`)

| Opción | Qué hace |
|---|---|
| `MEMORY_TEST_URL` | Enlace del test Memory. El botón lo abre en una pestaña nueva y pasa a la pantalla del código. Vacío = solo avanza. |
| `RESULTS_MODE` | `"download"` (por defecto) descarga un CSV al pulsar *Finalizar* · `"post"` envía un JSON a `SUBMIT_URL` · `"both"`. |
| `DOWNLOAD_FORMAT` | `"csv"` (una fila por participante, separador `;`) o `"json"`. |
| `SUBMIT_URL` | Dirección https que recibe el JSON, si se usa `"post"`. |
| `AUTOSAVE` | Guarda el progreso en el navegador para poder recargar sin perder respuestas. Se borra al finalizar. |

El CSV se llama `DIGISAM_<código>_<fecha>.csv`. El libro de códigos (qué valor corresponde a cada respuesta) está en el paquete privado, no en este repositorio.

Para empezar una participación nueva en el mismo dispositivo, usa el enlace *Nueva participación* de la pantalla final o añade `?nuevo` al final de la dirección.

## Cambiar textos o preguntas

Los textos no están en este repositorio en claro. Se editan en el paquete privado (`src/content.js`) y se vuelve a generar `js/content.enc.js`.
