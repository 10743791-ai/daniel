# IA Doble — ChatGPT + Gemini

Extensión lateral para Microsoft Edge (Manifest V3). Conversa con Gemini, utiliza búsqueda web y archivos adjuntos, dicta preguntas por voz y compara manualmente las respuestas con ChatGPT.

## Descargar e instalar en Microsoft Edge

El ZIP instalable se genera automáticamente en GitHub Actions, también para ejecuciones de Pull Request:

1. Abre la pestaña **Actions** del repositorio.
2. Entra en la ejecución más reciente de **Validate and package IA Doble**.
3. En **Artifacts**, descarga `ia-doble-edge-extension`.
4. Extrae el ZIP en una carpeta.
5. Abre `edge://extensions`, activa **Modo de desarrollador** y pulsa **Cargar descomprimida**.
6. Selecciona la carpeta extraída que contiene `manifest.json`.

El ZIP incluye `INSTALAR-EDGE.txt`. No incluye claves API; configúralas dentro de la extensión después de instalarla.

## Funciones de la versión 1.4.0
- Chat con Gemini Developer API mediante una clave de Google AI Studio.
- Descubrimiento paginado de modelos que anuncian el método \`generateContent\`.
- Varias conversaciones locales: crear, buscar, cambiar, renombrar, vaciar y eliminar. La búsqueda admite varias palabras y revisa títulos, mensajes y notas; al seleccionar un resultado se recupera la conversación guardada.
- Notas de contexto independientes por conversación (hasta 4.000 caracteres), guardadas localmente e incluidas en las consultas normales y con búsqueda web.
- Historial local y contexto limitado a los últimos 40 mensajes.
- Regenerar solo la última respuesta (evita mostrar acciones de regeneración engañosas en mensajes anteriores), detener consultas y límite de espera de dos minutos.
- Estados de envío sincronizados con la interfaz, controles desactivados durante una consulta y mejoras de accesibilidad/lectura.
- Copiar mensajes, exportar chats a Markdown y guardar comparaciones ChatGPT/Gemini.
- Comparación manual con ChatGPT y análisis asistido por Gemini de coincidencias, diferencias, posibles errores y puntos que requieren verificación.
- Exportar e importar copias de seguridad JSON con validación de estructura y tamaño.
- Idioma, instrucciones personalizadas y máximo de tokens configurables.
- **Búsqueda web con Google Search** a través de Gemini Interactions API, con enlaces de fuentes cuando el servicio los devuelve.
- **Adjuntar archivos** PDF, imágenes, audio, vídeo y archivos de texto/código en consultas normales de Gemini.
- **Dictado por voz** para escribir preguntas y lectura en voz alta de las respuestas.
- **ElevenLabs opcional**: guardar una clave API local, cargar y seleccionar voces, generar lectura realista, reproducir y descargar audio MP3. Si no se configura, continúa disponible la voz integrada del navegador.
- El atajo Enter respeta la composición IME y evita enviar texto antes de que el usuario confirme caracteres; Shift+Enter conserva el salto de línea.
- Validaciones automáticas con GitHub Actions y generación de ZIP instalable.

## Instalar en Microsoft Edge
1. Abre este repositorio y pulsa **Code → Download ZIP**.
2. Extrae el ZIP en una carpeta.
3. Abre \`edge://extensions\`.
4. Activa **Modo de desarrollador**.
5. Pulsa **Cargar descomprimida** y selecciona la carpeta que contiene \`manifest.json\`.
6. Abre el panel desde el icono de la extensión.

## Configurar Gemini
1. Crea una clave en [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Abre **Ajustes y conexión**.
3. Pega la clave y pulsa **Guardar clave**.
4. Pulsa **Cargar modelos** y selecciona uno disponible.
5. Envía una pregunta normal para probar la generación.

El botón **Validar clave** consulta el catálogo de modelos. El botón **Probar respuesta real** envía una solicitud pequeña de generación para comprobar clave, modelo y cuota; no guarda el resultado en el historial.

## Buscar en la web
1. Activa **Buscar en la web con Google** encima del cuadro de mensaje.
2. Escribe tu pregunta y envíala.
3. La extensión usa Gemini Interactions API con la herramienta \`google_search\`.
4. Si la API devuelve citas, aparecerán enlaces de fuentes debajo de la respuesta.

La búsqueda depende de la disponibilidad del modelo, la cuenta, la región y las cuotas de Google. Puede no estar disponible en todos los niveles de uso ni ser gratuita. La solicitud usa `store: false` y pasa el contexto de la conversación desde el panel, en lugar de encadenar una sesión guardada en Interactions. Esta versión no combina búsqueda web y archivos adjuntos en una misma consulta. Si la búsqueda falla, desactiva la casilla para hacer una consulta normal.

## Adjuntar archivos
1. Pulsa **Adjuntar archivos**.
2. Selecciona PDF, imágenes, audio, vídeo o archivos de texto/código.
3. Escribe lo que Gemini debe hacer con los archivos y envía la consulta.

Límites de esta versión:
- Máximo de 5 archivos y 10 MB en conjunto por consulta.
- Archivos de texto: hasta 30.000 caracteres por archivo y 40.000 combinados.
- Los medios se envían como datos inline a la API de Gemini. El modelo seleccionado debe admitir ese tipo de contenido.
- El texto extraído de los archivos de texto queda en el historial local. Los bytes de imágenes, PDF, audio y vídeo no se guardan en el historial; para volver a analizarlos, adjúntalos otra vez.
- Esta versión no admite directamente documentos Word/Excel/PowerPoint (\`.docx\`, \`.xlsx\`, \`.pptx\`). Convierte el documento a PDF o texto antes de adjuntarlo.
- Para archivos grandes, Google recomienda usar su Files API en lugar de datos inline; esta versión todavía no implementa ese flujo.

## Usar voz
- **Dictar** inicia el reconocimiento de voz si el navegador lo admite. Puede pedir permiso para usar el micrófono.
- **Leer** en un mensaje de Gemini utiliza la voz del sistema/navegador.
- **Detener voz** interrumpe la lectura en curso.
- El reconocimiento de voz no está disponible en todos los navegadores y, según el servicio de reconocimiento elegido por el navegador, el audio puede procesarse remotamente. La lectura en voz alta suele tener mayor compatibilidad.

## Voz con ElevenLabs
1. Obtén una clave API desde tu cuenta de [ElevenLabs](https://elevenlabs.io/app/settings/api-keys).
2. Abre **Ajustes y conexión**, pega la clave en la sección **Voz realista con ElevenLabs** y pulsa **Guardar clave**.
3. Pulsa **Cargar voces** y selecciona una voz.
4. En cualquier respuesta de Gemini pulsa **Leer**. La extensión generará y reproducirá el audio con ElevenLabs.
5. Usa **Descargar audio** para guardar el último MP3 generado o **Detener voz** para parar la reproducción.

La clave se almacena en `chrome.storage.local` del perfil de Edge, no se incluye en el repositorio ni en las copias de seguridad. Las solicitudes se envían directamente desde el navegador a la API de ElevenLabs. La generación consume el plan, cuota o créditos disponibles en tu cuenta: no es ilimitada ni se garantiza que sea gratuita. Si no hay clave o voz seleccionada, se usa la voz del navegador. No se ha probado con una cuenta ni una clave real del usuario.

## Notas de contexto por conversación
- Abre **Notas de contexto de esta conversación** debajo de los controles del chat.
- Escribe datos de proyecto o preferencias relevantes para ese chat y sal del campo para guardar.
- Las notas se conservan con la conversación y se incluyen como contexto en solicitudes Gemini, incluso con búsqueda web.
- No son memoria automática: solo se envían las notas que escribas. No guardes contraseñas ni datos sensibles.

## Comparar con ChatGPT
1. Envía una pregunta a Gemini.
2. Pulsa **Copiar pregunta + abrir ChatGPT**.
3. Pega la pregunta en ChatGPT y envíala.
4. Copia la respuesta de ChatGPT y pégala en el área de comparación.
5. Pulsa **Analizar diferencias con Gemini** para una revisión neutral; luego puedes guardar la comparación. Si ya analizaste y guardaste ese mismo par, no se creará una copia duplicada.

ChatGPT se abre en una pestaña independiente. La extensión no lee ni controla automáticamente las conversaciones de ChatGPT.

## Copias de seguridad
- **Exportar chat** descarga la conversación actual en Markdown.
- **Exportar todo** guarda conversaciones y comparaciones en JSON.
- **Importar JSON** combina conversaciones existentes con la copia seleccionada.
- La clave API nunca se incluye en los archivos de copia.

## Límites y seguridad
- Esta extensión no incluye la API de OpenAI ni usa tu suscripción de ChatGPT como API.
- Gemini requiere una clave API, conexión a Internet y cuota disponible. El acceso gratuito, límites y requisitos de facturación dependen de Google, la cuenta y la región.
- La clave se guarda en \`chrome.storage.local\` del perfil de Edge y se envía a Google mediante el encabezado \`x-goog-api-key\`. No compartas la clave ni el perfil del navegador.
- No incluye backend. La clave se usa desde el navegador; para un servicio multiusuario o público se necesita un backend seguro.
- La cancelación detiene la espera del navegador, pero no necesariamente revierte procesamiento que Google ya haya iniciado.
- La lectura/dictado de voz depende de la compatibilidad de Edge, Windows y los servicios de voz configurados.
- El código pasa validaciones automáticas de sintaxis y estructura, pero no se ha probado con la clave, cuota ni cuenta Gemini del usuario.

## Documentación oficial
- [Google Search grounding / Interactions API](https://ai.google.dev/gemini-api/docs/google-search)
- [API de Files y multimedia](https://ai.google.dev/gemini-api/docs/files)
- [Comprensión de audio](https://ai.google.dev/gemini-api/docs/audio)
- [API Web de Voz](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)\n- [Documentación oficial de ElevenLabs](https://elevenlabs.io/docs/api-reference/text-to-speech)
