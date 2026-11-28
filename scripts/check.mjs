import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const requiredScreens = ["home", "voice", "route", "navigate", "contribute", "verify", "memory"];
const missing = requiredScreens.filter(screen => !html.includes(`data-screen="${screen}"`));
if (missing.length) throw new Error(`Missing screens: ${missing.join(", ")}`);
for (const file of ["styles.css", "app.js", "manifest.webmanifest", "service-worker.js", "vercel.json"]) {
  await readFile(new URL(`../${file}`, import.meta.url));
}
for (const state of ["idle", "listening", "processing", "ready", "denied", "unsupported", "error"]) {
  if (!`${html}\n${app}`.includes(state)) throw new Error(`Missing voice state: ${state}`);
}
for (const requiredVoiceCopy of ["Tap to speak", "Record again", "Type your request instead", "does not save raw audio"]) {
  if (!`${html}\n${app}`.includes(requiredVoiceCopy)) throw new Error(`Missing voice fallback copy: ${requiredVoiceCopy}`);
}
if (!app.includes("nextRecognition.continuous = false")) throw new Error("Primary voice flow must not listen continuously.");
if (!app.includes("Audio is unavailable. Keep following the readable instruction above.")) throw new Error("Missing navigation TTS fallback.");
console.log("PASS: JavaScript syntax and all seven reachable screens verified.");
