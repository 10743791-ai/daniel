# IA Doble — ChatGPT + Gemini

Extensión de Microsoft Edge (Manifest V3) con un panel lateral para conversar con Gemini y comparar manualmente sus respuestas con ChatGPT.

## Funciones
- Chat con Gemini mediante la API oficial de Google AI.
- Carga de modelos compatibles con generateContent y selección de modelo.
- Varias conversaciones locales: crear, buscar, renombrar, vaciar y eliminar.
- Historial persistente en el perfil de Edge.
- Detener y regenerar respuestas, copiar mensajes y exportar conversaciones.
- Copia de seguridad e importación de chats en JSON.
- Comparación manual con ChatGPT.
- Idioma, instrucciones personalizadas y límite de tokens configurables.

## Instalar en Microsoft Edge
1. Abre Code en este repositorio y pulsa Download ZIP.
2. Extrae el ZIP en una carpeta.
3. Abre edge://extensions.
4. Activa Modo de desarrollador.
5. Pulsa Cargar descomprimida y selecciona esta carpeta.
6. Abre el panel desde el icono de la extensión.

## Configurar Gemini
1. Crea una clave en https://aistudio.google.com/app/apikey.
2. Abre el panel y entra en Ajustes.
3. Pega la clave y pulsa Guardar clave.
4. Pulsa Cargar modelos, selecciona un modelo y envía una pregunta.

## Comparar con ChatGPT
1. Envía una pregunta a Gemini.
2. Pulsa Copiar pregunta + abrir ChatGPT.
3. Pega la pregunta en ChatGPT y envíala.
4. Copia la respuesta y pégala en el cuadro de comparación.
5. Guarda la comparación.

## Límites reales
- ChatGPT se abre en una pestaña independiente. La extensión no lee ni controla automáticamente sus conversaciones; el intercambio es manual.
- Esta extensión no incluye la API de OpenAI ni usa la suscripción de ChatGPT como API.
- Gemini requiere clave API, Internet y cuota disponible. El acceso gratuito y sus límites dependen de Google, la cuenta y la región.
- La clave se guarda en chrome.storage.local del perfil de Edge y se envía directamente a Google mediante el encabezado x-goog-api-key. No compartas la clave ni el perfil del navegador.
- No incluye backend. Para uso multiusuario o despliegue público, se recomienda un servidor seguro.
- El código se publica para instalación y pruebas locales; no se afirma que haya sido probado con una clave o cuenta real.

## Archivos
- manifest.json: permisos y configuración.
- background.js: panel lateral.
- panel.html, panel.css y panel.js: interfaz y lógica.
