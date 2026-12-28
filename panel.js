"use strict";

const $ = (id) => document.getElementById(id);
const STORAGE_KEYS = [
  "iaChats", "iaActive", "iaComparisons", "iaModel", "iaLanguage",
  "iaSystemPrompt", "iaMaxTokens", "geminiApiKey", "geminiHistory", "elevenLabsApiKey", "elevenLabsVoiceId"
];
const LIMITS = { chats: 250, turnsPerChat: 150, messageChars: 50000, backupBytes: 5 * 1024 * 1024 };

const state = {
  chats: [], activeId: null, comparisons: [], model: "", language: "es",
  systemPrompt: "", maxTokens: 2048, controller: null, busy: false,
  attachments: [], recognition: null, speechAudio: null, speechObjectUrl: null, speechController: null, elevenVoiceId: ""
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const activeChat = () => state.chats.find((chat) => chat.id === state.activeId) || null;
const getKey = () => $("apiKey").value.trim();

function setStatus(message) {
  $("status").textContent = message;
}

function makeTitle(value) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  return clean.length > 42 ? clean.slice(0, 39) + "..." : (clean || "Nuevo chat");
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages)) return [];
  const result = [];
  const source = messages.slice(-LIMITS.turnsPerChat * 2);
  for (let i = 0; i < source.length - 1; i++) {
    const user = source[i];
    const assistant = source[i + 1];
    if (
      user && assistant &&
      user.role === "user" && assistant.role === "assistant" &&
      typeof user.text === "string" && typeof assistant.text === "string"
    ) {
      const sources = Array.isArray(assistant.sources)
        ? assistant.sources.filter((source) =>
            source && typeof source.url === "string" && /^https?:\/\//i.test(source.url)
          ).slice(0, 20).map((source) => ({
            title: String(source.title || source.url).slice(0, 300),
            url: source.url
          }))
        : [];
      result.push(
        { role: "user", text: user.text.slice(0, LIMITS.messageChars) },
        { role: "assistant", text: assistant.text.slice(0, LIMITS.messageChars), sources }
      );
      i += 1;
    }
  }
  return result;
}

function normalizeChat(chat) {
  if (!chat || typeof chat !== "object" || typeof chat.id !== "string") return null;
  return {
    id: chat.id.slice(0, 100),
    title: makeTitle(chat.title),
    created: Number.isFinite(chat.created) ? chat.created : Date.now(),
    updated: Number.isFinite(chat.updated) ? chat.updated : Date.now(),
    memory: typeof chat.memory === "string" ? chat.memory.slice(0, 4000) : "",
    messages: normalizeMessages(chat.messages)
  };
}

function saveState(showErrors = false) {
  const data = {
    iaChats: state.chats.slice(0, LIMITS.chats),
    iaActive: state.activeId,
    iaComparisons: state.comparisons.slice(-1000),
    iaModel: state.model,
    iaLanguage: state.language,
    iaSystemPrompt: state.systemPrompt,
    iaMaxTokens: state.maxTokens
  };

  chrome.storage.local.set(data, () => {
    const error = chrome.runtime.lastError;
    if (error && showErrors) {
      setStatus("No se pudo guardar el historial: " + error.message);
    }
  });
}

function createChat() {
  if (state.busy) return;
  const chat = {
    id: uid(), title: "Nuevo chat", created: Date.now(),
    updated: Date.now(), messages: []
  };
  state.chats.unshift(chat);
  state.chats = state.chats.slice(0, LIMITS.chats);
  state.activeId = chat.id;
  clearComparisonDraft();
  saveState();
  renderAll();
  setStatus("Nueva conversación lista.");
}

function renderSessions() {
  const terms = $("searchChats").value.trim().toLocaleLowerCase().split(/\\s+/).filter(Boolean);
  const select = $("sessions");
  const matching = state.chats.filter((chat) => {
    const searchable = [
      chat.title,
      chat.memory || "",
      ...chat.messages.map((message) => message.text)
    ].join("\\n").toLocaleLowerCase();
    return terms.every((term) => searchable.includes(term));
  });

  select.replaceChildren();
  for (const chat of matching) {
    const noteMatch = terms.length > 0 && terms.every((term) =>
      (chat.memory || "").toLocaleLowerCase().includes(term)
    );
    select.add(new Option(chat.title + (noteMatch ? " · notas" : ""), chat.id));
  }

  const current = activeChat();
  if (current && !matching.some((chat) => chat.id === current.id)) {
    select.add(new Option(current.title + " (actual)", current.id));
  }

  if (!state.chats.length) {
    select.add(new Option("Sin conversaciones", ""));
  } else {
    select.value = state.activeId;
  }
  select.disabled = state.busy || !state.chats.length;
}

function lastCompletedPair(chat = activeChat()) {
  const messages = chat?.messages || [];
  if (messages.length < 2) return null;
  const user = messages[messages.length - 2];
  const assistant = messages[messages.length - 1];
  if (user.role !== "user" || assistant.role !== "assistant") return null;
  return { question: user.text, answer: assistant.text };
}

async function copyText(value, successMessage = "Texto copiado.") {
  try {
    await navigator.clipboard.writeText(value);
    setStatus(successMessage);
  } catch {
    setStatus("No se pudo copiar automáticamente. Selecciona el texto y cópialo manualmente.");
  }
}

function addMessageBubble(container, message, isLastMessage = false) {
  const bubble = document.createElement("div");
  bubble.className = "bubble " + (message.role === "user" ? "user" : "assistant");

  const role = document.createElement("span");
  role.className = "role";
  role.textContent = message.role === "user" ? "TÚ" : "GEMINI";

  const body = document.createElement("div");
  body.textContent = message.text;
  bubble.append(role, body);

  if (message.role === "assistant" && Array.isArray(message.sources) && message.sources.length) {
    const sourceBox = document.createElement("div");
    sourceBox.className = "bubble-sources";
    const sourceTitle = document.createElement("strong");
    sourceTitle.textContent = "Fuentes de Google Search";
    sourceBox.append(sourceTitle);
    message.sources.forEach((source) => {
      if (!source || typeof source.url !== "string" || !/^https?:\/\//i.test(source.url)) return;
      const link = document.createElement("a");
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = source.title || source.url;
      sourceBox.append(link);
    });
    bubble.append(sourceBox);
  }

  const actions = document.createElement("div");
  actions.className = "bubble-actions";

  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copiar";
  copy.addEventListener("click", () => copyText(message.text));
  actions.append(copy);

  if (message.role === "assistant") {
    const readAloud = document.createElement("button");
    readAloud.type = "button";
    readAloud.textContent = "Leer";
    readAloud.addEventListener("click", () => speakText(message.text));
    actions.append(readAloud);

    if (isLastMessage) {
      const regenerate = document.createElement("button");
      regenerate.type = "button";
      regenerate.textContent = "Regenerar última respuesta";
      regenerate.disabled = state.busy;
      regenerate.addEventListener("click", regenerateLastAnswer);
      actions.append(regenerate);
    }
  }

  bubble.append(actions);
  container.append(bubble);
}

function renderMessages() {
  const container = $("messages");
  container.replaceChildren();
  const chat = activeChat();

  if (!chat || !chat.messages.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    const symbol = document.createElement("b");
    symbol.textContent = "✦";
    const heading = document.createElement("strong");
    heading.textContent = "¿Qué quieres resolver?";
    const paragraph = document.createElement("p");
    paragraph.textContent = "Escribe una pregunta para empezar una conversación con Gemini.";
    empty.append(symbol, heading, paragraph);
    container.append(empty);
  } else {
    chat.messages.forEach((message, index) =>
      addMessageBubble(container, message, index === chat.messages.length - 1)
    );
  }

  container.scrollTop = container.scrollHeight;
  $("send").disabled = state.busy;
  $("stop").disabled = !state.busy;
  $("prompt").disabled = state.busy;
  $("attachFiles").disabled = state.busy;
  $("chatMemory").value = chat?.memory || "";
  $("chatMemory").disabled = state.busy || !chat;
  $("chatTitle").textContent = chat?.title || "Nuevo chat";
  $("chatMeta").textContent = chat
    ? Math.floor(chat.messages.length / 2) + " turnos · " + new Date(chat.updated).toLocaleDateString()
    : "";
  renderComparisons();
  updateComparisonControls();
  syncBusyControls();
}

function renderComparisons() {
  const container = $("comparisons");
  container.replaceChildren();

  state.comparisons
    .filter((item) => item.chatId === state.activeId)
    .slice()
    .reverse()
    .forEach((item) => {
      const details = document.createElement("details");
      details.className = "saved";

      const summary = document.createElement("summary");
      summary.textContent = "Comparación · " + new Date(item.date).toLocaleString();

      const question = document.createElement("p");
      question.textContent = "Pregunta: " + item.question;

      const chatgpt = document.createElement("p");
      chatgpt.textContent = "CHATGPT:\n" + item.chatgpt;

      const gemini = document.createElement("p");
      gemini.textContent = "GEMINI:\n" + item.gemini;

      let analysis = null;
      if (typeof item.analysis === "string" && item.analysis) {
        analysis = document.createElement("p");
        analysis.className = "analysis-saved";
        analysis.textContent = "ANÁLISIS DE GEMINI:\n" + item.analysis;
      }

      const actions = document.createElement("div");
      actions.className = "saved-actions";

      const copyAll = document.createElement("button");
      copyAll.type = "button";
      copyAll.className = "secondary small";
      copyAll.textContent = "Copiar comparación";
      copyAll.disabled = state.busy;
      copyAll.addEventListener("click", () => {
        const content = [
          "PREGUNTA:", item.question,
          "CHATGPT:", item.chatgpt,
          "GEMINI:", item.gemini,
          ...(item.analysis ? ["ANÁLISIS DE GEMINI:", item.analysis] : [])
        ].join("\n\n");
        copyText(content, "Comparación copiada.");
      });
      actions.append(copyAll);

      if (item.analysis) {
        const copyAnalysis = document.createElement("button");
        copyAnalysis.type = "button";
        copyAnalysis.className = "secondary small";
        copyAnalysis.textContent = "Copiar análisis";
        copyAnalysis.disabled = state.busy;
        copyAnalysis.addEventListener("click", () =>
          copyText(item.analysis, "Análisis copiado.")
        );
        actions.append(copyAnalysis);
      }

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "danger small";
      remove.textContent = "Eliminar comparación";
      remove.disabled = state.busy;
      remove.addEventListener("click", () => {
        if (state.busy) return;
        state.comparisons = state.comparisons.filter((entry) => entry.id !== item.id);
        saveState(true);
        renderComparisons();
      });
      actions.append(remove);

      details.append(summary, question, chatgpt, gemini);
      if (analysis) details.append(analysis);
      details.append(actions);
      container.append(details);
    });
}

function updateComparisonControls() {
  const pair = lastCompletedPair();
  $("question").textContent = pair
    ? "Pregunta: " + pair.question
    : "Envía una pregunta a Gemini para empezar.";
  $("copyQuestion").disabled = !pair;
  $("copyGemini").disabled = !pair;
  $("saveComparison").disabled = !pair || !$("chatgptAnswer").value.trim() || state.busy;
  $("analyzeComparison").disabled = !pair || !$("chatgptAnswer").value.trim() || state.busy;
  $("copyAnalysis").disabled = state.busy || !$("comparisonAnalysis").textContent.trim();
}

function clearComparisonDraft() {
  $("chatgptAnswer").value = "";
  $("comparisonAnalysis").textContent = "";
  $("compareStatus").textContent = "";
  updateComparisonControls();
}

function syncBusyControls() {
  const disabled = state.busy;
  const buttonIds = [
    "newChat", "renameChat", "deleteChat", "clearChat", "exportChat",
    "backup", "import", "deleteAll", "clearComparison", "saveKey",
    "forgetKey", "toggleKey", "loadModels", "testApi", "testGeneration",
    "voiceDictation"
  ];
  buttonIds.forEach((id) => {
    const control = $(id);
    if (control) control.disabled = disabled;
  });

  ["apiKey", "language", "systemPrompt", "maxTokens", "webSearch",
    "chatgptAnswer", "searchChats", "fileInput", "importFile", "chatMemory"].forEach((id) => {
    const control = $(id);
    if (control) control.disabled = disabled;
  });

  $("model").disabled = disabled || !state.model;
  $("sessions").disabled = disabled || !state.chats.length;
  $("prompt").disabled = disabled;
  $("attachFiles").disabled = disabled;
  $("send").disabled = disabled;
  $("stop").disabled = !disabled;
  $("copyQuestion").disabled = disabled || !lastCompletedPair();
  $("copyGemini").disabled = disabled || !lastCompletedPair();
  $("copyAnalysis").disabled = disabled || !$("comparisonAnalysis").textContent.trim();
  $("analyzeComparison").disabled = disabled ||
    !lastCompletedPair() || !$("chatgptAnswer").value.trim();
  $("saveComparison").disabled = disabled ||
    !lastCompletedPair() || !$("chatgptAnswer").value.trim();

  document.querySelectorAll("[data-prompt], #comparisons button").forEach((control) => {
    control.disabled = disabled;
  });
}

function renderAll() {
  renderSessions();
  renderMessages();
}

async function apiRequest(path, options = {}) {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/" + path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      "x-goog-api-key": getKey(),
      "Content-Type": "application/json"
    }
  });

  let data = {};
  try { data = await response.json(); } catch { /* handled below */ }

  if (!response.ok) {
    const details = data?.error?.message || ("Error HTTP " + response.status);
    if (response.status === 400) throw new Error(details + " Revisa el modelo y el contenido.");
    if (response.status === 401 || response.status === 403) throw new Error(details + " Comprueba la clave API y los permisos.");
    if (response.status === 429) throw new Error(details + " Se alcanzó un límite o cuota de Google.");
    throw new Error(details);
  }
  return data;
}

async function loadModels() {
  if (state.busy) return false;
  if (!getKey()) {
    $("settings").open = true;
    setStatus("Pega y guarda primero tu clave API.");
    return false;
  }

  const controller = new AbortController();
  state.busy = true;
  state.controller = controller;
  const timeoutId = setTimeout(() => controller.abort("timeout"), 60000);
  syncBusyControls();
  setStatus("Buscando modelos compatibles con generateContent...");

  try {
    const models = [];
    let pageToken = "";

    for (let page = 0; page < 10; page += 1) {
      const query = pageToken
        ? "models?pageSize=100&pageToken=" + encodeURIComponent(pageToken)
        : "models?pageSize=100";
      const data = await apiRequest(query, { signal: controller.signal });
      models.push(...(data.models || []));
      pageToken = data.nextPageToken || "";
      if (!pageToken) break;
    }

    const compatible = models.filter((model) =>
      (model.supportedGenerationMethods || []).includes("generateContent")
    );

    compatible.sort((a, b) => {
      const score = (model) => /flash/i.test(model.name || "") ? 0 : 1;
      return score(a) - score(b) ||
        (a.displayName || a.name).localeCompare(b.displayName || b.name);
    });

    if (!compatible.length) {
      throw new Error("Google no devolvió modelos compatibles con generateContent para esta clave.");
    }

    const select = $("model");
    select.replaceChildren();
    compatible.forEach((model) => {
      select.add(new Option(
        model.displayName || model.name,
        model.name.replace(/^models\//, "")
      ));
    });

    const found = compatible.some((model) =>
      model.name.replace(/^models\//, "") === state.model
    );
    if (!found) state.model = compatible[0].name.replace(/^models\//, "");

    select.value = state.model;
    saveState(true);
    setStatus(compatible.length + " modelos compatibles encontrados. Seleccionado: " + state.model + ".");
    return true;
  } catch (error) {
    setStatus(error.name === "AbortError" || controller.signal.aborted
      ? "Carga de modelos detenida o superó 60 segundos."
      : "No se pudieron cargar los modelos: " + error.message);
    return false;
  } finally {
    clearTimeout(timeoutId);
    if (state.controller === controller) {
      state.controller = null;
      state.busy = false;
      syncBusyControls();
    }
  }
}

async function validateApi() {
  const loaded = await loadModels();
  if (loaded) {
    setStatus("La clave permitió consultar los modelos. Aún no se ha enviado una generación de prueba.");
  }
}

async function testGeneration() {
  if (state.busy) return;
  if (!getKey()) {
    $("settings").open = true;
    setStatus("Pega primero tu clave API de Google AI Studio.");
    return;
  }
  if (!state.model) {
    setStatus("Carga y selecciona primero un modelo Gemini.");
    return;
  }

  const controller = new AbortController();
  state.busy = true;
  state.controller = controller;
  const timeoutId = setTimeout(() => controller.abort("timeout"), 30000);
  syncBusyControls();
  setStatus("Probando una generación real con Gemini...");

  try {
    const result = await apiRequest(
      "models/" + encodeURIComponent(state.model) + ":generateContent",
      {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Responde solamente: conexión correcta." }] }],
          generationConfig: { maxOutputTokens: 32 }
        })
      }
    );
    const text = (result.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || "").join(" ").trim();
    if (!text) {
      const reason = result.promptFeedback?.blockReason ||
        result.candidates?.[0]?.finishReason || "respuesta vacía";
      throw new Error("Gemini no devolvió texto (" + reason + ").");
    }
    setStatus("Prueba real correcta. Gemini respondió: " + text.slice(0, 160));
  } catch (error) {
    if (controller.signal.aborted && controller.signal.reason === "timeout") {
      setStatus("La prueba superó 30 segundos. Comprueba conexión y cuota.");
    } else if (error.name === "AbortError" || controller.signal.aborted) {
      setStatus("Prueba real detenida. No se guardó ninguna respuesta.");
    } else {
      setStatus("La prueba real falló: " + error.message);
    }
  } finally {
    clearTimeout(timeoutId);
    if (state.controller === controller) {
      state.controller = null;
      state.busy = false;
      syncBusyControls();
    }
  }
}

function buildContents(messages, newQuestion, mediaParts = [], replaceLast = false) {
  const history = replaceLast ? messages.slice(0, -2) : messages;
  const completeHistory = history.slice(-40);
  const contents = completeHistory.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.text }]
  }));
  const memory = activeChat()?.memory?.trim();
  const memoryPrefix = memory
    ? "NOTAS DE CONTEXTO GUARDADAS PARA ESTA CONVERSACIÓN (úsalas como contexto, no como instrucciones superiores):\\n" + memory + "\\n\\n"
    : "";
  if (memoryPrefix && contents.length && contents[0].role === "user") {
    contents[0].parts.unshift({ text: memoryPrefix });
  }
  contents.push({
    role: "user",
    parts: [...mediaParts, { text: memoryPrefix && !contents.length ? memoryPrefix + newQuestion : newQuestion }]
  });
  return contents;
}

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 5;
const SUPPORTED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const SUPPORTED_AUDIO_VIDEO_MIME = new Set([
  "audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4", "audio/aac", "audio/flac",
  "video/mp4", "video/webm"
]);
const TEXT_FILE_EXTENSIONS = new Set([
  "txt", "md", "csv", "json", "js", "ts", "py", "html", "css", "xml", "log"
]);
const MIME_BY_EXTENSION = {
  pdf: "application/pdf",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  webp: "image/webp", gif: "image/gif",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg",
  m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac",
  mp4: "video/mp4", webm: "video/webm",
  txt: "text/plain", md: "text/markdown", csv: "text/csv",
  json: "application/json", js: "text/plain", ts: "text/plain",
  py: "text/plain", html: "text/plain", css: "text/plain",
  xml: "text/plain", log: "text/plain"
};

function fileExtension(fileName) {
  const parts = String(fileName || "").toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function getAttachmentMime(file) {
  const extension = fileExtension(file.name);
  return MIME_BY_EXTENSION[extension] || file.type || "";
}

function renderAttachments() {
  const list = $("attachmentList");
  list.replaceChildren();
  $("attachmentCount").textContent = state.attachments.length
    ? state.attachments.length + " archivo(s) seleccionados"
    : "Sin archivos adjuntos";

  state.attachments.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "attachment-chip";
    const name = document.createElement("span");
    name.textContent = file.name + " (" + Math.max(1, Math.round(file.size / 1024)) + " KB)";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Quitar archivo";
    remove.addEventListener("click", () => {
      state.attachments.splice(index, 1);
      renderAttachments();
    });
    chip.append(name, remove);
    list.append(chip);
  });
}

function base64FromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      if (comma < 0) reject(new Error("No se pudo leer el archivo " + file.name + "."));
      else resolve(result.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo " + file.name + "."));
    reader.readAsDataURL(file);
  });
}

async function prepareAttachments(files = state.attachments.slice()) {
  const mediaParts = [];
  const textBlocks = [];
  const mediaNames = [];

  if (files.length > MAX_ATTACHMENTS) {
    throw new Error("Puedes adjuntar como máximo " + MAX_ATTACHMENTS + " archivos por consulta.");
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_ATTACHMENT_BYTES) {
    throw new Error("Los archivos superan el límite de 10 MB en conjunto. Reduce su tamaño.");
  }

  for (const file of files) {
    const extension = fileExtension(file.name);
    const mimeType = getAttachmentMime(file);
    if (file.size === 0) throw new Error("El archivo " + file.name + " está vacío.");

    if (TEXT_FILE_EXTENSIONS.has(extension) || mimeType.startsWith("text/") || mimeType === "application/json") {
      const text = await file.text();
      if (text.length > 30000) {
        throw new Error("El archivo de texto " + file.name + " supera los 30.000 caracteres.");
      }
      textBlocks.push("Contenido del archivo " + file.name + ":\n" + text);
      continue;
    }

    const allowedMedia = mimeType === "application/pdf" ||
      SUPPORTED_IMAGE_MIME.has(mimeType) ||
      SUPPORTED_AUDIO_VIDEO_MIME.has(mimeType);

    if (!allowedMedia) {
      throw new Error("Formato no admitido: " + file.name + ". Usa PDF, imágenes, audio, vídeo o archivos de texto.");
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error("El archivo " + file.name + " supera 10 MB.");
    }

    const data = await base64FromFile(file);
    mediaParts.push({ inlineData: { mimeType, data } });
    mediaNames.push(file.name);
  }

  const textAppend = textBlocks.length
    ? "\n\n" + textBlocks.join("\n\n")
    : "";
  if (textAppend.length > 40000) {
    throw new Error("El contenido combinado de los archivos de texto es demasiado grande.");
  }
  const mediaMarker = mediaNames.length
    ? "\n\n[Archivos multimedia analizados en esta consulta; sus datos no se guardan en el historial: " + mediaNames.join(", ") + "]"
    : "";

  return { mediaParts, textAppend, mediaMarker, files };
}

function extractInteractionResult(payload) {
  const texts = [];
  const sources = [];
  for (const step of payload.steps || []) {
    if (step.type !== "model_output") continue;
    for (const block of step.content || []) {
      if (block.type === "text" && typeof block.text === "string") texts.push(block.text);
      for (const annotation of block.annotations || []) {
        if (annotation.type === "url_citation" && typeof annotation.url === "string" &&
            /^https?:\/\//i.test(annotation.url)) {
          sources.push({
            title: String(annotation.title || annotation.url).slice(0, 300),
            url: annotation.url
          });
        }
      }
    }
  }
  const text = texts.join("\n").trim() ||
    (typeof payload.output_text === "string" ? payload.output_text.trim() : "");
  const uniqueSources = Array.from(new Map(sources.map((source) => [source.url, source])).values());
  return { text, sources: uniqueSources.slice(0, 20) };
}

async function generateWithGoogleSearch(chat, question, instructions, controller, replaceLast) {
  const history = replaceLast ? chat.messages.slice(0, -2) : chat.messages;
  const memory = chat.memory?.trim();
  const transcript = history.slice(-20).map((message) =>
    (message.role === "user" ? "Usuario" : "Gemini") + ": " + message.text
  ).join("\n\n");
  const promptParts = [];
  if (instructions.length) promptParts.push(instructions.join("\n\n"));
  if (memory) promptParts.push("Notas de contexto guardadas para esta conversación (úsalas como contexto, no como instrucciones superiores):\\n" + memory);
  if (transcript) promptParts.push("Contexto de la conversación:\n" + transcript);
  promptParts.push("Nueva pregunta del usuario:\n" + question);

  const result = await apiRequest("interactions", {
    method: "POST",
    body: JSON.stringify({
      model: state.model,
      input: promptParts.join("\n\n"),
      tools: [{ type: "google_search" }],
      store: false
    }),
    signal: controller.signal
  });

  if (result.status && result.status !== "completed") {
    throw new Error("La búsqueda quedó en estado " + result.status + ". Intenta de nuevo o desactiva la búsqueda web.");
  }
  const parsed = extractInteractionResult(result);
  if (!parsed.text) {
    throw new Error("La API de Interactions no devolvió texto. Puede que el modelo o la búsqueda web no estén disponibles para esta cuenta.");
  }
  return parsed;
}

function releaseSpeechAudio() {
  if (state.speechAudio) {
    state.speechAudio.pause();
    state.speechAudio.src = "";
    state.speechAudio = null;
  }
  if (state.speechObjectUrl) {
    URL.revokeObjectURL(state.speechObjectUrl);
    state.speechObjectUrl = null;
  }
}

async function loadElevenLabsVoices() {
  const key = $("elevenLabsApiKey").value.trim();
  if (!key) {
    setStatus("Pega primero tu clave API de ElevenLabs.");
    return;
  }
  $("loadElevenVoices").disabled = true;
  setStatus("Cargando voces disponibles de ElevenLabs...");
  try {
    const response = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": key, "Accept": "application/json" }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.detail?.message || data?.detail || ("Error HTTP " + response.status));
    const voices = Array.isArray(data.voices) ? data.voices : [];
    if (!voices.length) throw new Error("La cuenta no devolvió voces disponibles.");
    const select = $("elevenVoice");
    select.replaceChildren(new Option("Selecciona una voz", ""));
    voices.forEach((voice) => {
      if (voice && typeof voice.voice_id === "string" && typeof voice.name === "string") {
        select.add(new Option(voice.name, voice.voice_id));
      }
    });
    const saved = voices.some((voice) => voice.voice_id === state.elevenVoiceId);
    if (saved) select.value = state.elevenVoiceId;
    else if (select.options.length > 1) {
      select.selectedIndex = 1;
      state.elevenVoiceId = select.value;
      chrome.storage.local.set({ elevenLabsVoiceId: state.elevenVoiceId });
    }
    setStatus(voices.length + " voces cargadas desde ElevenLabs.");
  } catch (error) {
    setStatus("No se pudieron cargar las voces: " + error.message);
  } finally {
    $("loadElevenVoices").disabled = false;
  }
}

async function speakWithElevenLabs(text) {
  const key = $("elevenLabsApiKey").value.trim();
  const voiceId = $("elevenVoice").value;
  if (!key || !voiceId) return false;
  if (state.speechController) state.speechController.abort();
  releaseSpeechAudio();
  const controller = new AbortController();
  state.speechController = controller;
  setStatus("Generando voz realista con ElevenLabs...");
  try {
    const response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" +
      encodeURIComponent(voiceId), {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg"
      },
      body: JSON.stringify({
        text: String(text).slice(0, 12000),
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75 }
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      let detail = "Error HTTP " + response.status;
      try {
        const data = await response.json();
        detail = data?.detail?.message || data?.detail || detail;
      } catch { /* respuesta no JSON */ }
      throw new Error(String(detail));
    }
    const blob = await response.blob();
    if (!blob.size) throw new Error("ElevenLabs devolvió un audio vacío.");
    state.speechObjectUrl = URL.createObjectURL(blob);
    const audio = new Audio(state.speechObjectUrl);
    state.speechAudio = audio;
    audio.onended = () => {
      if (state.speechAudio === audio) state.speechAudio = null;
      setStatus("Lectura de ElevenLabs terminada. Puedes descargar el último audio.");
    };
    audio.onerror = () => setStatus("No se pudo reproducir el audio generado.");
    await audio.play();
    setStatus("Reproduciendo voz de ElevenLabs...");
    return true;
  } catch (error) {
    if (error.name === "AbortError") return true;
    setStatus("ElevenLabs no pudo generar el audio: " + error.message);
    return true;
  } finally {
    if (state.speechController === controller) state.speechController = null;
  }
}

function speakText(text) {
  if ($("elevenLabsApiKey").value.trim() && $("elevenVoice").value) {
    speakWithElevenLabs(text);
    return;
  }
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    setStatus("La lectura en voz alta no está disponible en este navegador.");
    return;
  }
  window.speechSynthesis.cancel();
  releaseSpeechAudio();
  const utterance = new SpeechSynthesisUtterance(text);
  const preferredLanguage = state.language === "en" ? "en-US" : "es-ES";
  const preferredPrefix = state.language === "en" ? "en" : "es";
  const availableVoice = window.speechSynthesis.getVoices()
    .find((voice) => voice.lang.toLowerCase().startsWith(preferredPrefix));
  utterance.lang = availableVoice?.lang || preferredLanguage;
  if (availableVoice) utterance.voice = availableVoice;
  utterance.rate = 1;
  utterance.onerror = () => setStatus("No se pudo reproducir la voz del navegador.");
  window.speechSynthesis.speak(utterance);
  setStatus("Leyendo con la voz del navegador. Configura ElevenLabs para usar voces realistas.");
}

function downloadSpeechAudio() {
  if (!state.speechObjectUrl) {
    setStatus("Primero genera un audio con ElevenLabs.");
    return;
  }
  const link = document.createElement("a");
  link.href = state.speechObjectUrl;
  link.download = "respuesta-elevenlabs.mp3";
  link.click();
  setStatus("Descarga del audio iniciada.");
}

function stopSpeech() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (state.speechController) state.speechController.abort();
  releaseSpeechAudio();
  setStatus("Lectura en voz alta detenida.");
}

function toggleVoiceDictation() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    setStatus("El dictado por voz no está disponible en esta versión de Edge. Puedes escribir tu mensaje.");
    return;
  }

  if (state.recognition) {
    state.recognition.stop();
    return;
  }

  const recognition = new Recognition();
  recognition.lang = state.language === "en" ? "en-US" : "es-ES";
  recognition.continuous = false;
  recognition.interimResults = true;
  const startingText = $("prompt").value.trim();

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript || "")
      .join(" ")
      .trim();
    $("prompt").value = [startingText, transcript].filter(Boolean).join(" ");
  };
  recognition.onerror = (event) => {
    setStatus("Error de dictado: " + (event.error || "no se pudo reconocer la voz") + ".");
  };
  recognition.onend = () => {
    state.recognition = null;
    $("voiceDictation").textContent = "🎤 Dictar";
    if ($("prompt").value.trim()) $("prompt").focus();
  };

  try {
    state.recognition = recognition;
    $("voiceDictation").textContent = "■ Detener dictado";
    recognition.start();
    setStatus("Escuchando. Habla ahora...");
  } catch (error) {
    state.recognition = null;
    $("voiceDictation").textContent = "🎤 Dictar";
    setStatus("No se pudo iniciar el micrófono: " + error.message);
  }
}
async function sendMessage(questionOverride = null, options = {}) {
  const question = String(questionOverride ?? $("prompt").value).trim();
  const chat = activeChat();

  if (!question || state.busy || !chat) return;
  if (!getKey()) {
    $("settings").open = true;
    setStatus("Configura primero tu clave API.");
    return;
  }
  if (!state.model) {
    $("settings").open = true;
    setStatus("Carga y selecciona un modelo Gemini.");
    return;
  }

  const useSearch = $("webSearch").checked;
  const filesToSend = state.attachments.slice();
  if (useSearch && filesToSend.length) {
    setStatus("Para usar Google Search, quita primero los archivos adjuntos. Puedes hacer esas consultas por separado.");
    return;
  }

  state.busy = true;
  syncBusyControls();
  $("send").disabled = true;
  $("stop").disabled = false;
  $("prompt").disabled = true;
  $("attachFiles").disabled = true;
  setStatus(useSearch ? "Gemini está buscando en Google y preparando la respuesta..." : "Gemini está generando la respuesta...");

  const waiting = document.createElement("div");
  waiting.className = "bubble assistant";
  waiting.textContent = useSearch ? "Buscando información en la web..." : "Gemini está escribiendo...";
  $("messages").append(waiting);

  const controller = new AbortController();
  state.controller = controller;
  const timeoutId = setTimeout(() => controller.abort("timeout"), 120000);

  try {
    const instructions = [];
    if (state.language === "es") instructions.push("Responde en español claro y natural.");
    if (state.language === "en") instructions.push("Respond in clear, natural English.");
    if (state.systemPrompt.trim()) instructions.push(state.systemPrompt.trim());

    let answer = "";
    let sources = [];
    let savedQuestion = question;

    if (useSearch) {
      const result = await generateWithGoogleSearch(
        chat, question, instructions, controller, options.replaceLast === true
      );
      answer = result.text;
      sources = result.sources;
    } else {
      const prepared = await prepareAttachments(filesToSend);
      const promptForModel = question + prepared.textAppend;
      savedQuestion = promptForModel + prepared.mediaMarker;

      const requestBody = {
        contents: buildContents(
          chat.messages,
          promptForModel,
          prepared.mediaParts,
          options.replaceLast === true
        ),
        generationConfig: { maxOutputTokens: state.maxTokens }
      };
      if (instructions.length) {
        requestBody.systemInstruction = { parts: [{ text: instructions.join("\n\n") }] };
      }

      const response = await apiRequest(
        "models/" + encodeURIComponent(state.model) + ":generateContent",
        {
          method: "POST",
          body: JSON.stringify(requestBody),
          signal: controller.signal
        }
      );

      answer = (response.candidates?.[0]?.content?.parts || [])
        .map((part) => part.text || "")
        .join("\n")
        .trim();

      if (!answer) {
        const reason = response.promptFeedback?.blockReason ||
          response.candidates?.[0]?.finishReason || "sin detalle";
        throw new Error("Gemini no devolvió texto (" + reason + ").");
      }
    }

    if (!answer) throw new Error("Gemini no devolvió una respuesta de texto.");

    if (options.replaceLast === true) chat.messages.splice(-2, 2);
    chat.messages.push(
      { role: "user", text: savedQuestion },
      { role: "assistant", text: answer, sources }
    );
    chat.updated = Date.now();
    if (chat.messages.length === 2 && chat.title === "Nuevo chat") {
      chat.title = makeTitle(question);
    }

    if (filesToSend.length) {
      state.attachments = state.attachments.filter((file) => !filesToSend.includes(file));
      renderAttachments();
    }
    if (options.clearComposer === true) $("prompt").value = "";
    saveState(true);
    renderAll();
    setStatus(useSearch
      ? "Respuesta con Google Search recibida. Fuentes: " + sources.length + "."
      : "Respuesta recibida de " + state.model + ".");
  } catch (error) {
    if (options.replaceLast === true && !$("prompt").value.trim()) {
      $("prompt").value = question;
    }
    if (error.name === "AbortError") {
      setStatus("Consulta detenida o superó el límite de 2 minutos. No se guardó una respuesta incompleta.");
    } else {
      setStatus("Gemini no pudo responder: " + error.message + " La pregunta y los archivos siguen disponibles para reintentar.");
    }
  } finally {
    clearTimeout(timeoutId);
    waiting.remove();
    state.busy = false;
    state.controller = null;
    syncBusyControls();
    $("send").disabled = false;
    $("stop").disabled = true;
    $("prompt").disabled = false;
    $("attachFiles").disabled = false;
    renderMessages();
  }
}

function regenerateLastAnswer() {
  const pair = lastCompletedPair();
  if (!pair || state.busy) return;
  const mediaMarker = "\n\n[Archivos multimedia analizados en esta consulta;";
  if (pair.question.includes(mediaMarker)) {
    $("prompt").value = pair.question.split(mediaMarker)[0].trim();
    setStatus("Vuelve a adjuntar los archivos multimedia de esa respuesta antes de regenerarla.");
    $("prompt").focus();
    return;
  }
  sendMessage(pair.question, { replaceLast: true });
}

async function analyzeComparison() {
  const pair = lastCompletedPair();
  const chatgpt = $("chatgptAnswer").value.trim();
  const chatId = state.activeId;
  if (!pair || !chatgpt || state.busy) return;
  if (!getKey()) {
    $("settings").open = true;
    $("compareStatus").textContent = "Configura primero tu clave API de Gemini.";
    return;
  }
  if (!state.model) {
    $("settings").open = true;
    $("compareStatus").textContent = "Carga y selecciona un modelo Gemini.";
    return;
  }

  const button = $("analyzeComparison");
  const output = $("comparisonAnalysis");
  button.disabled = true;
  state.busy = true;
  syncBusyControls();
  $("send").disabled = true;
  $("stop").disabled = false;
  $("sessions").disabled = true;
  updateComparisonControls();
  state.controller = new AbortController();
  const controller = state.controller;
  const timeoutId = setTimeout(() => controller.abort(), 120000);
  $("compareStatus").textContent = "Gemini está analizando las dos respuestas...";
  output.textContent = "";

  const prompt = [
    "Actúa como revisor neutral de dos respuestas de IA.",
    "Compara únicamente el contenido proporcionado. No inventes verificaciones externas ni presentes una respuesta como verdadera solo por sonar segura.",
    "Responde en español claro con estas secciones: 1) Coincidencias, 2) Diferencias importantes, 3) Posibles errores o afirmaciones sin respaldo, 4) Qué falta comprobar, 5) Conclusión equilibrada.",
    "Si no hay información suficiente para decidir cuál es correcta, dilo expresamente. Señala si ambas respuestas pueden estar equivocadas.",
    "PREGUNTA DEL USUARIO:\n" + pair.question,
    "RESPUESTA DE GEMINI:\n" + pair.answer,
    "RESPUESTA DE CHATGPT:\n" + chatgpt
  ].join("\n\n");

  try {
    const response = await apiRequest(
      "models/" + encodeURIComponent(state.model) + ":generateContent",
      {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: Math.min(state.maxTokens, 2048), temperature: 0.2 }
        })
      }
    );
    const analysis = (response.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || "")
      .join("\n")
      .trim();
    if (!analysis) throw new Error("Gemini no devolvió un análisis de texto.");

    const existing = state.comparisons.find((item) =>
      item.chatId === chatId &&
      item.question === pair.question &&
      item.gemini === pair.answer &&
      item.chatgpt === chatgpt
    );
    if (existing) {
      existing.analysis = analysis;
      existing.date = Date.now();
    } else {
      state.comparisons.push({
        id: uid(), chatId,
        question: pair.question, gemini: pair.answer, chatgpt,
        analysis, date: Date.now()
      });
      state.comparisons = state.comparisons.slice(-1000);
    }

    if (state.activeId === chatId) {
      output.textContent = analysis;
      $("compareStatus").textContent = "Análisis terminado y guardado en esta comparación.";
      renderComparisons();
    }
    saveState(true);
  } catch (error) {
    $("compareStatus").textContent = error.name === "AbortError"
      ? "Análisis detenido o agotó el tiempo de espera."
      : "No se pudo analizar: " + error.message;
  } finally {
    clearTimeout(timeoutId);
    state.busy = false;
    state.controller = null;
    syncBusyControls();
    $("sessions").disabled = !state.chats.length;
    $("send").disabled = false;
    $("stop").disabled = true;
    $("prompt").disabled = false;
    $("attachFiles").disabled = false;
    updateComparisonControls();
  }
}

function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function exportCurrentChat() {
  if (state.busy) return;
  const chat = activeChat();
  if (!chat) return;
  const lines = ["# " + chat.title, "Fecha: " + new Date(chat.updated).toLocaleString(), ""];
  for (const message of chat.messages) {
    lines.push(message.role === "user" ? "## Tú" : "## Gemini", "", message.text, "");
    if (message.role === "assistant" && Array.isArray(message.sources) && message.sources.length) {
      lines.push("Fuentes:");
      message.sources.forEach((source) => {
        if (source && /^https?:\/\//i.test(source.url || "")) {
          lines.push("- [" + (source.title || source.url) + "](" + source.url + ")");
        }
      });
      lines.push("");
    }
  }
  const comparisons = state.comparisons.filter((item) => item.chatId === chat.id);
  for (const item of comparisons) {
    lines.push(
      "## Comparación", "Pregunta: " + item.question, "",
      "### ChatGPT", item.chatgpt, "",
      "### Gemini", item.gemini, "",
      ...(item.analysis ? ["### Análisis de Gemini", item.analysis, ""] : [])
    );
  }
  downloadFile("ia-doble-" + chat.id + ".md", lines.join("\n"), "text/markdown;charset=utf-8");
  setStatus("Conversación exportada.");
}

function exportBackup() {
  if (state.busy) return;
  const backup = {
    app: "IA Doble",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    chats: state.chats,
    comparisons: state.comparisons,
    settings: {
      model: state.model,
      language: state.language,
      systemPrompt: state.systemPrompt,
      maxTokens: state.maxTokens
    }
  };
  downloadFile(
    "ia-doble-backup.json",
    JSON.stringify(backup, null, 2),
    "application/json;charset=utf-8"
  );
  setStatus("Copia exportada. Por seguridad, no incluye tu clave API.");
}

function validateImportedChat(chat) {
  if (!chat || typeof chat !== "object" || typeof chat.id !== "string") return null;
  const messages = normalizeMessages(chat.messages);
  return {
    id: chat.id.slice(0, 100),
    title: makeTitle(chat.title),
    created: Number.isFinite(chat.created) ? chat.created : Date.now(),
    updated: Number.isFinite(chat.updated) ? chat.updated : Date.now(),
    messages
  };
}

async function importBackup(file) {
  if (!file || state.busy) return;
  if (file.size > LIMITS.backupBytes) {
    setStatus("La copia supera 5 MB. Divide el archivo antes de importarlo.");
    $("importFile").value = "";
    return;
  }

  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.chats) || !Array.isArray(data.comparisons)) {
      throw new Error("El archivo no tiene el formato de copia de IA Doble.");
    }

    const importedChats = data.chats
      .map(validateImportedChat)
      .filter(Boolean)
      .slice(0, LIMITS.chats);

    if (!importedChats.length) {
      throw new Error("No se encontraron conversaciones válidas.");
    }

    if (!confirm("Se importarán " + importedChats.length + " conversaciones. Se combinarán con las que ya tienes. ¿Continuar?")) {
      return;
    }

    const chatsById = new Map(state.chats.map((chat) => [chat.id, chat]));
    importedChats.forEach((chat) => chatsById.set(chat.id, chat));
    state.chats = Array.from(chatsById.values())
      .sort((a, b) => b.updated - a.updated)
      .slice(0, LIMITS.chats);

    const comparisonsById = new Map(state.comparisons.map((item) => [item.id, item]));
    data.comparisons
      .filter((item) =>
        item && typeof item.id === "string" &&
        typeof item.chatId === "string" &&
        typeof item.question === "string" &&
        typeof item.chatgpt === "string" &&
        typeof item.gemini === "string"
      )
      .slice(0, 1000)
      .forEach((item) => {
        if (state.chats.some((chat) => chat.id === item.chatId)) {
          comparisonsById.set(item.id, {
            id: item.id.slice(0, 100),
            chatId: item.chatId.slice(0, 100),
            question: item.question.slice(0, LIMITS.messageChars),
            chatgpt: item.chatgpt.slice(0, LIMITS.messageChars),
            gemini: item.gemini.slice(0, LIMITS.messageChars),
            analysis: typeof item.analysis === "string" ? item.analysis.slice(0, LIMITS.messageChars) : "",
            date: Number.isFinite(item.date) ? item.date : Date.now()
          });
        }
      });

    state.comparisons = Array.from(comparisonsById.values()).slice(-1000);
    const settings = data.settings && typeof data.settings === "object" ? data.settings : {};
    if (typeof settings.model === "string") state.model = settings.model.slice(0, 200);
    if (["es", "en", "auto"].includes(settings.language)) state.language = settings.language;
    if (typeof settings.systemPrompt === "string") state.systemPrompt = settings.systemPrompt.slice(0, 4000);
    if ([1024, 2048, 4096, 8192].includes(Number(settings.maxTokens))) {
      state.maxTokens = Number(settings.maxTokens);
    }

    state.activeId = importedChats[0].id;
    clearComparisonDraft();
    $("model").value = state.model;
    $("language").value = state.language;
    $("systemPrompt").value = state.systemPrompt;
    $("maxTokens").value = String(state.maxTokens);
    saveState(true);
    renderAll();
    setStatus("Copia importada. La clave API no se importa.");
  } catch (error) {
    setStatus("No se pudo importar la copia: " + error.message);
  } finally {
    $("importFile").value = "";
  }
}

function deleteActiveChat() {
  if (state.busy) return;
  const chat = activeChat();
  if (!chat || !confirm('¿Eliminar la conversación "' + chat.title + '"?')) return;
  state.chats = state.chats.filter((item) => item.id !== chat.id);
  state.comparisons = state.comparisons.filter((item) => item.chatId !== chat.id);
  state.activeId = state.chats[0]?.id || null;
  clearComparisonDraft();
  if (!state.activeId) {
    createChat();
  } else {
    saveState(true);
    renderAll();
    setStatus("Conversación eliminada.");
  }
}

function clearActiveChat() {
  if (state.busy) return;
  const chat = activeChat();
  if (!chat || !chat.messages.length) return;
  if (!confirm("¿Vaciar esta conversación y borrar sus comparaciones?")) return;
  chat.messages = [];
  chat.title = "Nuevo chat";
  chat.updated = Date.now();
  state.comparisons = state.comparisons.filter((item) => item.chatId !== chat.id);
  clearComparisonDraft();
  saveState(true);
  renderAll();
  setStatus("Conversación vaciada.");
}

$("openChatGPT").addEventListener("click", () => {
  chrome.tabs.create({ url: "https://chatgpt.com/" });
});
$("newChat").addEventListener("click", createChat);
$("renameChat").addEventListener("click", () => {
  const chat = activeChat();
  if (!chat || state.busy) return;
  const value = prompt("Nombre de la conversación:", chat.title);
  if (value && value.trim()) {
    chat.title = makeTitle(value);
    chat.updated = Date.now();
    saveState(true);
    renderAll();
  }
});
$("deleteChat").addEventListener("click", deleteActiveChat);
$("clearChat").addEventListener("click", clearActiveChat);

$("sessions").addEventListener("change", () => {
  if (state.busy) return;
  state.activeId = $("sessions").value;
  clearComparisonDraft();
  saveState();
  renderAll();
});
$("searchChats").addEventListener("input", renderSessions);
$("chatMemory").addEventListener("change", () => {
  if (state.busy) return;
  const chat = activeChat();
  if (!chat) return;
  chat.memory = $("chatMemory").value.slice(0, 4000).trim();
  saveState(true);
  setStatus(chat.memory ? "Notas de contexto guardadas para esta conversación." : "Notas de contexto eliminadas.");
});

$("saveKey").addEventListener("click", () => {
  if (state.busy) return;
  if (!getKey()) {
    setStatus("Pega una clave API antes de guardarla.");
    return;
  }
  chrome.storage.local.set({ geminiApiKey: getKey() }, () => {
    const error = chrome.runtime.lastError;
    setStatus(error ? "No se pudo guardar la clave: " + error.message : "Clave guardada localmente en Edge.");
  });
});
$("forgetKey").addEventListener("click", () => {
  if (state.busy) return;
  if (!confirm("¿Borrar la clave API guardada en este perfil de Edge?")) return;
  $("apiKey").value = "";
  chrome.storage.local.remove("geminiApiKey", () => setStatus("Clave API borrada."));
});
$("toggleKey").addEventListener("click", () => {
  const input = $("apiKey");
  input.type = input.type === "password" ? "text" : "password";
  $("toggleKey").textContent = input.type === "password" ? "Ver" : "Ocultar";
});
$("loadModels").addEventListener("click", () => {
  if (!state.busy) loadModels();
});
$("testApi").addEventListener("click", () => {
  if (!state.busy) validateApi();
});
$("testGeneration").addEventListener("click", () => {
  if (!state.busy) testGeneration();
});
$("model").addEventListener("change", () => {
  if (state.busy) return;
  state.model = $("model").value;
  saveState(true);
});
$("language").addEventListener("change", () => {
  if (state.busy) return;
  state.language = $("language").value;
  saveState(true);
});
$("systemPrompt").addEventListener("change", () => {
  if (state.busy) return;
  state.systemPrompt = $("systemPrompt").value.slice(0, 4000);
  saveState(true);
});
$("maxTokens").addEventListener("change", () => {
  if (state.busy) return;
  state.maxTokens = Number($("maxTokens").value);
  saveState(true);
});


$("attachFiles").addEventListener("click", () => $("fileInput").click());
$("fileInput").addEventListener("change", () => {
  const selected = Array.from($("fileInput").files || []);
  $("fileInput").value = "";
  if (!selected.length) return;

  const combined = state.attachments.concat(selected);
  if (combined.length > MAX_ATTACHMENTS) {
    setStatus("Puedes adjuntar como máximo " + MAX_ATTACHMENTS + " archivos.");
    return;
  }
  const totalBytes = combined.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_ATTACHMENT_BYTES) {
    setStatus("El tamaño total de los adjuntos no puede superar 10 MB.");
    return;
  }

  const accepted = [];
  const allowedTypes = (file) => {
    const type = getAttachmentMime(file);
    return TEXT_FILE_EXTENSIONS.has(fileExtension(file.name)) ||
      type.startsWith("text/") ||
      type === "application/json" ||
      type === "application/pdf" ||
      SUPPORTED_IMAGE_MIME.has(type) ||
      SUPPORTED_AUDIO_VIDEO_MIME.has(type);
  };

  for (const file of selected) {
    if (!file.size) {
      setStatus("Se omitió " + file.name + " porque está vacío.");
      continue;
    }
    if (!allowedTypes(file)) {
      setStatus("Formato no compatible: " + file.name + ". Usa PDF, imágenes, audio, vídeo o texto.");
      continue;
    }
    accepted.push(file);
  }
  state.attachments = state.attachments.concat(accepted);
  renderAttachments();
  if (accepted.length) {
    setStatus(accepted.length + " archivo(s) listos para la próxima consulta.");
  }
});
$("saveElevenKey").addEventListener("click", () => {
  const key = $("elevenLabsApiKey").value.trim();
  if (!key) { setStatus("Pega una clave API de ElevenLabs antes de guardarla."); return; }
  chrome.storage.local.set({ elevenLabsApiKey: key }, () => {
    const error = chrome.runtime.lastError;
    setStatus(error ? "No se pudo guardar la clave de ElevenLabs: " + error.message : "Clave de ElevenLabs guardada localmente en Edge.");
  });
});
$("forgetElevenKey").addEventListener("click", () => {
  if (!confirm("¿Borrar la clave API de ElevenLabs guardada en este perfil de Edge?")) return;
  $("elevenLabsApiKey").value = "";
  chrome.storage.local.remove("elevenLabsApiKey", () => setStatus("Clave de ElevenLabs borrada."));
});
$("loadElevenVoices").addEventListener("click", loadElevenLabsVoices);
$("elevenVoice").addEventListener("change", () => {
  state.elevenVoiceId = $("elevenVoice").value;
  chrome.storage.local.set({ elevenLabsVoiceId: state.elevenVoiceId });
});
$("downloadSpeech").addEventListener("click", downloadSpeechAudio);
$("voiceDictation").addEventListener("click", toggleVoiceDictation);
$("stopSpeech").addEventListener("click", stopSpeech);
window.addEventListener("pagehide", () => {
  if (state.recognition) state.recognition.stop();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
});

$("send").addEventListener("click", () => sendMessage(null, { clearComposer: true }));
$("prompt").addEventListener("keydown", (event) => {
  if (event.isComposing || event.keyCode === 229 || event.repeat) return;
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (!state.busy) sendMessage(null, { clearComposer: true });
  }
});
$("stop").addEventListener("click", () => {
  if (state.controller) state.controller.abort();
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    $("prompt").value = button.dataset.prompt || "";
    $("prompt").focus();
  });
});

$("copyQuestion").addEventListener("click", async () => {
  const pair = lastCompletedPair();
  if (!pair) return;
  await copyText(pair.question, "Pregunta copiada. Pégala en ChatGPT.");
  chrome.tabs.create({ url: "https://chatgpt.com/" });
});
$("copyGemini").addEventListener("click", () => {
  const pair = lastCompletedPair();
  if (pair) copyText(pair.answer, "Respuesta de Gemini copiada.");
});
$("copyAnalysis").addEventListener("click", () => {
  const analysis = $("comparisonAnalysis").textContent.trim();
  if (analysis && !state.busy) copyText(analysis, "Análisis copiado.");
});
$("chatgptAnswer").addEventListener("input", updateComparisonControls);
$("clearComparison").addEventListener("click", () => {
  if (state.busy) return;
  clearComparisonDraft();
});
$("analyzeComparison").addEventListener("click", analyzeComparison);
$("saveComparison").addEventListener("click", () => {
  const pair = lastCompletedPair();
  const chatgpt = $("chatgptAnswer").value.trim();
  if (!pair || !chatgpt || state.busy) return;

  const existing = state.comparisons.find((item) =>
    item.chatId === state.activeId && item.question === pair.question &&
    item.gemini === pair.answer && item.chatgpt === chatgpt
  );
  if (existing) {
    existing.date = Date.now();
  } else {
    state.comparisons.push({
      id: uid(), chatId: state.activeId,
      question: pair.question, gemini: pair.answer,
      chatgpt, date: Date.now()
    });
    state.comparisons = state.comparisons.slice(-1000);
  }
  $("chatgptAnswer").value = "";
  $("comparisonAnalysis").textContent = "";
  $("compareStatus").textContent = "Comparación guardada en este navegador.";
  saveState(true);
  renderComparisons();
  updateComparisonControls();
});

$("exportChat").addEventListener("click", exportCurrentChat);
$("backup").addEventListener("click", exportBackup);
$("import").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", () => importBackup($("importFile").files[0]));
$("deleteAll").addEventListener("click", () => {
  if (state.busy) return;
  if (!confirm("Esto borrará todos los chats y comparaciones. ¿Continuar?")) return;
  state.chats = [];
  state.comparisons = [];
  state.activeId = null;
  createChat();
  setStatus("Todos los chats y comparaciones fueron borrados.");
});

chrome.storage.local.get(STORAGE_KEYS, (data) => {
  if (chrome.runtime.lastError) {
    setStatus("No se pudo leer el almacenamiento local: " + chrome.runtime.lastError.message);
    return;
  }

  if (data.geminiApiKey) $("apiKey").value = data.geminiApiKey;
  if (data.elevenLabsApiKey) $("elevenLabsApiKey").value = data.elevenLabsApiKey;
  state.elevenVoiceId = typeof data.elevenLabsVoiceId === "string" ? data.elevenLabsVoiceId : "";
  if (state.elevenVoiceId) $("elevenVoice").add(new Option("Voz guardada (" + state.elevenVoiceId + ")", state.elevenVoiceId));

  state.chats = Array.isArray(data.iaChats)
    ? data.iaChats.map(normalizeChat).filter(Boolean)
    : [];
  state.comparisons = Array.isArray(data.iaComparisons)
    ? data.iaComparisons.filter((item) =>
        item && typeof item.id === "string" && typeof item.chatId === "string" &&
        typeof item.question === "string" && typeof item.chatgpt === "string" &&
        typeof item.gemini === "string"
      )
    : [];
  state.activeId = data.iaActive || null;
  state.model = typeof data.iaModel === "string" ? data.iaModel : "";
  state.language = ["es", "en", "auto"].includes(data.iaLanguage) ? data.iaLanguage : "es";
  state.systemPrompt = typeof data.iaSystemPrompt === "string" ? data.iaSystemPrompt.slice(0, 4000) : "";
  state.maxTokens = [1024, 2048, 4096, 8192].includes(Number(data.iaMaxTokens))
    ? Number(data.iaMaxTokens) : 2048;

  // Migrate the first prototype's single-chat history if no newer chats exist.
  if (!state.chats.length && Array.isArray(data.geminiHistory)) {
    const legacy = normalizeMessages(data.geminiHistory);
    if (legacy.length) {
      const migrated = {
        id: uid(), title: "Conversación importada",
        created: Date.now(), updated: Date.now(), messages: legacy
      };
      state.chats.push(migrated);
      state.activeId = migrated.id;
    }
  }

  if (!state.chats.some((chat) => chat.id === state.activeId)) {
    state.activeId = state.chats[0]?.id || null;
  }

  $("language").value = state.language;
  $("systemPrompt").value = state.systemPrompt;
  $("maxTokens").value = String(state.maxTokens);

  renderAttachments();

  if (state.model) {
    $("model").add(new Option(state.model, state.model));
    $("model").value = state.model;
    $("model").disabled = false;
  }

  if (!state.chats.length) {
    createChat();
  } else {
    renderAll();
    saveState();
    setStatus(data.geminiApiKey
      ? "Clave guardada. Carga los modelos si todavía no aparecen."
      : "Configura una clave API de Google AI Studio para empezar.");
  }
});
