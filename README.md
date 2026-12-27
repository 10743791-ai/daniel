# IA Doble — ChatGPT + Gemini

Extensión de Microsoft Edge Manifest V3. Abre Gemini en un panel lateral y permite comparar sus respuestas con ChatGPT mediante intercambio manual.

## Funciones de la versión 1.1.0
- Conexión con Gemini Developer API mediante una clave API de Google AI Studio.
- Descubrimiento paginado de modelos y filtro por el método \`generateContent\`.
- Varias conversaciones locales: crear, buscar, cambiar de chat, renombrar, vaciar y eliminar.
- Historial local y contexto limitado a los últimos 40 mensajes.
- Limpieza del campo de comparación al cambiar o eliminar conversaciones para evitar mezclar respuestas de chats distintos.
- GitHub Actions comprueba la sintaxis y estructura del proyecto y genera un ZIP instalable como artefacto.
- Regenerar la última respuesta sin borrar la respuesta anterior si falla el nuevo intento.
- Detener una consulta y límite de espera de dos minutos.
- Copiar mensajes, exportar chats a Markdown y guardar comparaciones.
- Importar y combinar copias de seguridad JSON con validación de tamaño y estructura.
- Configurar idioma, instrucciones personalizadas y máximo de tokens.
- Migración básica del historial del primer prototipo cuando todavía está disponible en el almacenamiento local.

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
4. Pulsa **Cargar modelos** y selecciona un modelo que aparezca.
5. Escribe una pregunta y pulsa **Enviar**.

El botón **Validar clave** consulta el catálogo de modelos. No genera una respuesta de prueba ni garantiza que el proyecto tenga cuota disponible. Para confirmar la generación, envía una pregunta normal.

## Comparar con ChatGPT
1. Envía una pregunta a Gemini.
2. Pulsa **Copiar pregunta + abrir ChatGPT**.
3. Pega la pregunta en ChatGPT y envíala.
4. Copia la respuesta de ChatGPT y pégala en el campo de comparación.
5. Pulsa **Guardar comparación**.

## Copias de seguridad
- **Exportar chat** descarga la conversación actual en Markdown.
- **Exportar todo** guarda conversaciones y comparaciones en JSON.
- **Importar JSON** combina conversaciones existentes con la copia seleccionada.
- La clave API nunca se incluye en los archivos de copia.

## Límites y seguridad
- ChatGPT se abre en una pestaña independiente. La extensión no lee ni controla automáticamente sus conversaciones; el intercambio es manual.
- Esta extensión no incluye la API de OpenAI ni usa la suscripción de ChatGPT como API.
- Gemini requiere una clave API, conexión a Internet y cuota disponible. El acceso gratuito, límites y requisitos de facturación dependen de Google, la cuenta y la región.
- La clave se guarda en \`chrome.storage.local\` del perfil de Edge y se envía directamente a Google mediante el encabezado \`x-goog-api-key\`. No compartas la clave ni el perfil del navegador.
- No incluye un servidor backend. La clave se utiliza desde el navegador; para un despliegue multiusuario se debe diseñar un backend seguro.
- La cancelación detiene la espera del navegador, pero no necesariamente revierte procesamiento que el proveedor ya haya iniciado.
- No se ha probado con la cuenta ni la clave del usuario. La validación automática del repositorio comprueba estructura, JSON, JavaScript e IDs HTML, no la disponibilidad real del servicio Gemini.

## Documentación oficial
- [Modelos de Gemini](https://ai.google.dev/gemini-api/docs/models)
- [Generar contenido con Gemini](https://ai.google.dev/gemini-api/docs/text-generation)
- [Referencia de la API](https://ai.google.dev/api)
