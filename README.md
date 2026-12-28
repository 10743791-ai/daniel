# IA Doble — Gemini y ChatGPT en Microsoft Edge

Extensión de panel lateral para **Microsoft Edge (Manifest V3)**. Usa Gemini con tu propia clave API, permite buscar en la web y analizar archivos, y facilita comparar respuestas con ChatGPT de forma manual.

> Versión documentada: **1.3.11**. La extensión no accede automáticamente a tus chats de ChatGPT.

## Contenido
- [Funciones](#funciones)
- [Instalación](#instalación)
- [Configurar Gemini](#configurar-gemini)
- [Buscar en la web](#buscar-en-la-web)
- [Adjuntar archivos](#adjuntar-archivos)
- [Usar voz](#usar-voz)
- [Notas y conversaciones](#notas-y-conversaciones)
- [Comparar con ChatGPT](#comparar-con-chatgpt)
- [Copias de seguridad](#copias-de-seguridad)
- [Privacidad y límites](#privacidad-y-límites)

## Funciones
- Conversaciones locales con Gemini Developer API; selección de modelos disponibles.
- Historial, búsqueda en conversaciones y notas, instrucciones personalizadas e idioma configurable.
- Búsqueda web con Google Search desde Gemini Interactions API, con fuentes cuando la API las devuelve.
- Adjuntar PDF, imágenes, audio, vídeo y archivos de texto o código.
- Dictado de preguntas y lectura en voz alta de respuestas, según compatibilidad del navegador.
- Copiar mensajes, exportar chats a Markdown y hacer copias de seguridad JSON.
- Comparar manualmente respuestas de Gemini y ChatGPT; Gemini puede ayudar a analizar coincidencias y diferencias.

## Instalación
1. En GitHub, selecciona **Code → Download ZIP** y extrae el archivo.
2. Abre `edge://extensions` en Edge y activa **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta que contiene `manifest.json`.
4. Abre IA Doble desde el icono de la extensión o el panel lateral.

## Configurar Gemini
1. Crea una clave en [Google AI Studio](https://aistudio.google.com/app/apikey).
2. En la extensión, abre **Ajustes y conexión**, pega la clave y pulsa **Guardar clave**.
3. Pulsa **Cargar modelos** y selecciona uno disponible.
4. Envía una pregunta para probar la conexión.

**Validar clave** consulta el catálogo de modelos. **Probar respuesta real** envía una solicitud pequeña para comprobar generación y cuota; no guarda esa respuesta en el historial.

## Buscar en la web
Activa **Buscar en la web con Google** antes de enviar la pregunta. La extensión usa `google_search` mediante Gemini Interactions API; las citas aparecen si el servicio las devuelve. La disponibilidad depende del modelo, la cuenta, la región y la cuota.

La solicitud usa `store: false` y envía el contexto desde el panel. La búsqueda web y los archivos adjuntos no se pueden combinar en una sola consulta. Si la búsqueda no está disponible, desactívala para enviar una consulta normal.

## Adjuntar archivos
Pulsa **Adjuntar archivos**, selecciona los archivos y escribe qué quieres que Gemini haga con ellos. Límites por consulta:
- Hasta **5 archivos** y **10 MB** en total.
- Archivos de texto: hasta **30.000 caracteres por archivo** y **40.000 caracteres combinados**.
- Se admiten PDF, imágenes, audio, vídeo y texto/código; el modelo debe admitir el tipo de contenido.
- No se admiten directamente `.docx`, `.xlsx` ni `.pptx`; conviértelos a PDF o texto.
- Los archivos multimedia se envían a Gemini como datos inline. Los bytes de imágenes, PDF, audio y vídeo no se conservan en el historial; adjúntalos otra vez para analizarlos de nuevo. El texto extraído de archivos de texto sí puede quedar en el historial local.

## Usar voz
- **Dictar** convierte voz en texto si el navegador ofrece reconocimiento compatible; puede solicitar acceso al micrófono.
- **Leer** reproduce una respuesta con la voz del sistema. **Detener voz** interrumpe la lectura.
- El reconocimiento puede depender de servicios de voz del navegador y procesar audio remotamente.

## Notas y conversaciones
Cada conversación tiene notas de contexto propias (hasta **4.000 caracteres**). Escríbelas en **Notas de contexto de esta conversación**; se guardan con ese chat y se incluyen en consultas normales y de búsqueda web. Solo se envían las notas que escribas: no es memoria automática. No incluyas contraseñas ni información sensible.

El historial se guarda localmente y las solicitudes usan como contexto los últimos **40 mensajes**. Puedes crear, buscar, cambiar, renombrar, vaciar y eliminar conversaciones.

## Comparar con ChatGPT
1. Envía una pregunta a Gemini.
2. Pulsa **Copiar pregunta + abrir ChatGPT**, pega la pregunta en la pestaña nueva y envíala.
3. Copia la respuesta de ChatGPT y pégala en el área de comparación de la extensión.
4. Pulsa **Analizar diferencias con Gemini** y, si quieres, guarda la comparación.

La extensión no lee ni controla automáticamente ChatGPT y no incluye la API de OpenAI. No usa una suscripción de ChatGPT como API.

## Copias de seguridad
- **Exportar chat** descarga la conversación actual en Markdown.
- **Exportar todo** guarda conversaciones y comparaciones en un archivo JSON.
- **Importar JSON** combina los datos importados con las conversaciones existentes.
- La clave API no se incluye en las copias.

## Privacidad y límites
- La clave API se guarda en `chrome.storage.local` del perfil de Edge y se envía a Google mediante el encabezado `x-goog-api-key`. Protege la clave y tu perfil del navegador.
- La extensión no incluye un servidor propio: la clave se utiliza desde el navegador. No la distribuyas como servicio multiusuario o público sin implementar un backend seguro.
- Gemini requiere Internet y cuota disponible. Los precios, cuotas y requisitos de facturación dependen de Google, tu cuenta y región.
- Cancelar una solicitud detiene la espera en el navegador, pero no necesariamente revierte el procesamiento que Google ya haya iniciado.
- La compatibilidad de voz depende de Edge, Windows y los servicios configurados.

## Documentación
- [Google Search grounding e Interactions API](https://ai.google.dev/gemini-api/docs/google-search)
- [Files API](https://ai.google.dev/gemini-api/docs/files)
- [Comprensión de audio](https://ai.google.dev/gemini-api/docs/audio)
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
