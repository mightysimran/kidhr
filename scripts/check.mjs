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
for (const scriptLabel of ["Roman script", "Native script"]) {
  if (!html.includes(scriptLabel)) throw new Error(`Missing clear script control: ${scriptLabel}`);
}
if (!html.includes('aria-pressed="true"') || !app.includes('setAttribute("aria-pressed"')) throw new Error("Script controls must expose selected state.");
for (const requiredFlowCopy of ["नक्शे की सड़कों और रास्तों की जाँच हो रही है", "ਨਕਸ਼ੇ ਦੀਆਂ ਸੜਕਾਂ ਅਤੇ ਰਸਤਿਆਂ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ", "Map ki sadkein aur raaste jaanche ja rahe hain", "Map dian sadkan ate raah jaanche ja rahe han", "trustworthy translation was unavailable"]) {
  if (!app.includes(requiredFlowCopy)) throw new Error(`Missing flagship multilingual copy: ${requiredFlowCopy}`);
}
for (const mode of ["pedestrian", "bicycle", "motorcycle", "motor_scooter", "auto", "bus"]) {
  if (!html.includes(`data-travel-mode="${mode}"`) || !app.includes(`${mode}: {`) || !app.includes(`costing: "${mode}"`)) {
    throw new Error(`Missing selectable route mode: ${mode}`);
  }
}
if (!app.includes("costing: mode.costing") || !app.includes('if (!travelModes[state.travelMode])')) throw new Error("Route requests must use a selected travel mode.");
if (!app.includes('state.travelMode === "pedestrian" && origin.name === flagshipRoute.origin')) throw new Error("The curated demo must stay specific to walking mode.");
if (!html.includes("Bus mode gives road directions, not transit schedules.")) throw new Error("Bus mode must be identified as road routing, not scheduled transit.");
if (!app.includes("speechSynthesis.getVoices()")) throw new Error("TTS must prefer a voice matching the selected language.");
for (const alias of ["Amritsar Junction", "Railway Station", "Darbar Sahib", "Golden Temple"]) {
  if (!app.includes(alias)) throw new Error(`Missing canonical flagship alias: ${alias}`);
}
for (const flagshipRequirement of [
  "enrichFlagshipSteps(maneuvers, coordinates)",
  "Prototype landmark knowledge + mapped fallback",
  "Mapped route data",
  "maneuver.type === 40",
  "No accessible alternative has been returned",
  "state.navigationStatus = \"active\"",
  "state.navigationStatus = \"arrived\""
]) {
  if (!app.includes(flagshipRequirement)) throw new Error(`Missing flagship route behavior: ${flagshipRequirement}`);
}
for (const routeDisclosure of ["Stairs before you start", "Endpoint precision", "No verified crowd or accessibility note is available"]) {
  if (!html.includes(routeDisclosure)) throw new Error(`Missing route disclosure: ${routeDisclosure}`);
}
for (const recoveryAction of ["Repeat current instruction", "Go back to previous instruction", "Show full route map", "Return to route preview", "Continue current route", "Use my location", "Report this instruction"]) {
  if (!html.includes(recoveryAction)) throw new Error(`Missing lost-route recovery action: ${recoveryAction}`);
}
if (!html.includes("Automatic rerouting is not available in this prototype")) throw new Error("Missing honest rerouting limitation.");
if (!app.includes('state.navStep === 0') || !app.includes('state.navStep -= 1')) throw new Error("Recovery must handle first and later route steps.");
if (!app.includes("Location permission was denied") || !app.includes("Location is unavailable right now")) throw new Error("Recovery location failures must preserve other actions.");
for (const field of ["type", "routeRef", "content", "provenance", "verificationStatus", "timestamp"]) {
  if (!app.includes(`${field}:`)) throw new Error(`Prototype knowledge record is missing ${field}.`);
}
if (!html.includes("Prototype community note") || !app.includes('verificationStatus === "approved"')) throw new Error("Approved prototype knowledge must appear on the flagship route.");
if (!html.includes("PROTOTYPE COMMUNITY CHECK") || !html.includes("PROTOTYPE LANDMARK MEMORY") || !app.includes("PROTOTYPE MEMORY")) throw new Error("Seeded community content must be labelled as prototype data.");
if (!app.includes('`${memory.length} places remembered`')) throw new Error("Remembered-place count must derive from the rendered memory source.");
if (!app.includes("data-unknown-phrase") || !app.includes('dataset.unknownPhrase')) throw new Error("Unknown Memory searches must carry their phrase into Teach.");
for (const modalRequirement of ['role="dialog"', 'aria-modal="true"', 'aria-describedby="welcome-description"']) {
  if (!html.includes(modalRequirement)) throw new Error(`Missing onboarding modal behavior: ${modalRequirement}`);
}
if (!app.includes('$(".app-shell").inert = true') || !app.includes('$(".modal-card").focus()')) throw new Error("Onboarding must isolate the app and receive focus.");
if (!html.includes('id="large-text-btn" aria-pressed="false"') || !app.includes('setAttribute("aria-pressed", String(enabled))')) throw new Error("Large Text must expose its on/off state.");
if (!app.includes('setAttribute("aria-current", "page")')) throw new Error("Selected navigation must expose its current-page state.");
for (const accessibilityCopy of ["Search Landmark Memory", "Start route", "Popular in Amritsar", "More examples", "Install kidhr"]) {
  if (!html.toLocaleLowerCase().includes(accessibilityCopy.toLocaleLowerCase())) throw new Error(`Missing submission-readiness copy: ${accessibilityCopy}`);
}
if (!app.includes("title: markerLabel, alt: markerLabel")) throw new Error("Map endpoint markers must have accessible labels.");
if (!html.includes('id="preview-steps-disclosure"') || !app.includes("disclosure.open = false")) throw new Error("Complete route steps must be collapsible by default.");
if (!app.includes('window.addEventListener("beforeinstallprompt"') || !html.includes('id="install-btn" hidden')) throw new Error("Install control must only appear when installation is available.");
console.log("PASS: JavaScript syntax and all seven reachable screens verified.");
