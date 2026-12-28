import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const fail = (message) => {
  console.error("VALIDATION FAILED:", message);
  process.exitCode = 1;
};
const read = async (path) => {
  try { return await readFile(path, "utf8"); }
  catch { fail("Missing required file: " + path); return ""; }
};

const manifestText = await read("manifest.json");
let manifest;
try { manifest = JSON.parse(manifestText); }
catch { fail("manifest.json is not valid JSON."); }

const html = await read("panel.html");
const js = await read("panel.js");
await read("panel.css");
await read("background.js");
await read("README.md");

if (manifest) {
  const visibleVersion = html.match(/<small>([^<]+)<\/small>/)?.[1];
  if (visibleVersion !== manifest.version) {
    fail("Visible panel version does not match manifest.json.");
  }
  if (manifest.manifest_version !== 3) fail("manifest_version must be 3.");
  if (!manifest.permissions?.includes("storage")) fail("Missing storage permission.");
  if (!manifest.permissions?.includes("sidePanel")) fail("Missing sidePanel permission.");
  if (!manifest.host_permissions?.some((entry) => entry.includes("api.elevenlabs.io"))) {
    fail("Missing ElevenLabs API host permission.");
  }
  if (!manifest.host_permissions?.some((entry) => entry.includes("generativelanguage.googleapis.com"))) {
    fail("Missing Gemini API host permission.");
  }
  for (const path of [manifest.side_panel?.default_path, manifest.background?.service_worker]) {
    if (!path || !existsSync(path)) fail("Manifest references a missing file: " + path);
  }
}

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const uniqueIds = new Set(ids);
if (uniqueIds.size !== ids.length) fail("panel.html contains duplicate id attributes.");

const referencedIds = [...js.matchAll(/\$\("([^"]+)"\)/g)].map((match) => match[1]);
for (const id of new Set(referencedIds)) {
  if (!uniqueIds.has(id)) fail('panel.js references missing HTML id: "' + id + '".');
}

if (!html.includes('src="panel.js"')) fail("panel.html does not load panel.js.");
if (!html.includes('href="panel.css"')) fail("panel.html does not load panel.css.");
if (!js.includes('"x-goog-api-key"')) fail("Gemini API key header is missing.");
if (!js.includes("supportedGenerationMethods")) fail("Model capability filtering is missing.");
if (!js.includes('type: "google_search"')) fail("Google Search integration is missing.");
if (!js.includes("inlineData")) fail("Inline file attachment support is missing.");
if (!js.includes("SpeechRecognition") || !js.includes("speechSynthesis")) fail("Browser voice controls are missing.");
if (!js.includes("api.elevenlabs.io/v1/text-to-speech/") || !js.includes('"xi-api-key"')) fail("ElevenLabs text-to-speech integration is missing.");
for (const id of ["webSearch", "fileInput", "attachmentList", "attachFiles", "voiceDictation", "stopSpeech", "elevenLabsApiKey", "elevenVoice", "saveElevenKey", "forgetElevenKey", "loadElevenVoices", "downloadSpeech"]) {
  if (!uniqueIds.has(id)) fail('Missing new feature control: "' + id + '".');
}
if (js.includes("?key=")) fail("Do not put the API key in the URL query string.");
if (js.includes("innerHTML =") && !js.includes('innerHTML = "<')) {
  fail("Review dynamic HTML insertion; use textContent for user content.");
}

if (process.exitCode) process.exit(process.exitCode);
console.log("IA Doble validation passed.");
console.log("Checked: Manifest V3, required files, HTML IDs, script/style references and Gemini API configuration.");
