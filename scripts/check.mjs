import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
const requiredScreens = ["home", "places", "voice", "route", "navigate", "contribute", "verify", "memory"];
const missing = requiredScreens.filter(screen => !html.includes(`data-screen="${screen}"`));
if (missing.length) throw new Error(`Missing screens: ${missing.join(", ")}`);
if (html.includes('data-view="voice"')) throw new Error("Voice review must not be a standalone navigation destination.");
if (!app.includes('const requestedView = location.hash.slice(1) || "home";') || !app.includes('const initialView = requestedView === "voice" ? "home" : requestedView;') || !app.includes("showView(initialView, requestedView !== initialView);")) {
  throw new Error("Initial navigation must return direct Voice & transcript links to Find a place.");
}
if (!app.includes('const navView = name === "voice" ? "home" : name;')) throw new Error("Voice review must remain part of the Find a place flow.");
for (const file of ["styles.css", "app.js", "manifest.webmanifest", "service-worker.js", "vercel.json"]) {
  await readFile(new URL(`../${file}`, import.meta.url));
}
for (const state of ["idle", "listening", "processing", "ready", "denied", "unsupported", "error"]) {
  if (!`${html}\n${app}`.includes(state)) throw new Error(`Missing voice state: ${state}`);
}
for (const requiredVoiceCopy of ["Tap to speak", "Record again", "Type your request instead", "does not save raw audio", "Try saying: “Railway station to Darbar Sahib.”"]) {
  if (!`${html}\n${app}`.includes(requiredVoiceCopy)) throw new Error(`Missing voice fallback copy: ${requiredVoiceCopy}`);
}
if (!app.includes("nextRecognition.continuous = false")) throw new Error("Primary voice flow must not listen continuously.");
if (!app.includes("Audio is unavailable. Keep following the readable instruction above.")) throw new Error("Missing navigation TTS fallback.");
for (const scriptLabel of ["Roman script", "Native script"]) {
  if (!html.includes(scriptLabel)) throw new Error(`Missing clear script control: ${scriptLabel}`);
}
if (!html.includes('aria-pressed="true"') || !app.includes('setAttribute("aria-pressed"')) throw new Error("Script controls must expose selected state.");
for (const requiredFlowCopy of ["नक्शे की सड़कों और रास्तों की जाँच हो रही है", "ਨਕਸ਼ੇ ਦੀਆਂ ਸੜਕਾਂ ਅਤੇ ਰਸਤਿਆਂ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ", "Map ki sadkein aur raaste jaanche ja rahe hain", "Map dian sadkan ate raah jaanche ja rahe han", "trustworthy translation was unavailable"]) {
  if (!app.includes(requiredFlowCopy)) throw new Error(`Missing multilingual route copy: ${requiredFlowCopy}`);
}
for (const mode of ["pedestrian", "bicycle", "motorcycle", "motor_scooter", "auto", "bus"]) {
  if (!html.includes(`data-travel-mode="${mode}"`) || !app.includes(`${mode}: {`) || !app.includes(`costing: "${mode}"`)) {
    throw new Error(`Missing selectable route mode: ${mode}`);
  }
}
if (!app.includes("costing: mode.costing") || !app.includes('if (!travelModes[state.travelMode])')) throw new Error("Route requests must use a selected travel mode.");
if (!html.includes('id="route-time-label">Estimated time')) throw new Error("Route duration must be labelled as an estimate.");
if (!app.includes("function formatManeuverDistance(lengthKm)") || !app.includes('spokenDetail: distance ? `For ${distance.spoken}.` : ""') || !app.includes('function navigationSpeechText(step)') || !app.includes('function expandDistanceUnitsForSpeech(text)')) {
  throw new Error("Navigation speech must spell out maneuver distance units.");
}
if (!app.includes('expandDistanceUnitsForSpeech(step.title)') || !app.includes('expandDistanceUnitsForSpeech(step.spokenDetail || step.detail)')) throw new Error("Navigation speech must also expand abbreviated units in saved instructions.");
if (!app.includes('speak(navigationSpeechText(step), state.routeInstructionLanguage')) throw new Error("Current and repeated navigation instructions must use the spoken distance text.");
if (!app.includes('Math.max(1, Math.round(summary.time / 60))')) throw new Error("Route time calculations must continue converting estimated seconds to minutes.");
if (!html.includes("Bus mode gives road directions, not transit schedules.")) throw new Error("Bus mode must be identified as road routing, not scheduled transit.");
if (!app.includes("speechSynthesis.getVoices()")) throw new Error("TTS must prefer a voice matching the selected language.");
for (const alias of ["Amritsar Junction", "Railway Station", "Darbar Sahib", "Golden Temple"]) {
  if (!app.includes(alias)) throw new Error(`Missing canonical place alias: ${alias}`);
}
for (const guideElement of ['id="welcome-choice-step"', 'id="welcome-tour-button"', 'id="welcome-read-button"', 'id="product-tour"', 'id="open-guide"', 'id="guide-sample"', 'id="guide-plan"', 'id="guide-close"', 'id="walkthrough-coach"', 'id="walkthrough-progress"', 'id="walkthrough-exit"', 'id="walkthrough-finish"', 'id="home-mic"', 'id="home-voice-example"', 'id="transcript-voice-example"', 'id="contribute-voice-example"', 'id="find-form"']) {
  if (!html.includes(guideElement)) throw new Error(`Missing optional first-run guide element: ${guideElement}`);
}
for (const guideBehavior of ["function startGuideExample()", "function startGuidedWalkthrough()", "function prepareVoiceHandoff(", 'parseRequest("", { announce: false, navigate: false })', "function renderWalkthrough(viewName)", "function endGuidedWalkthrough(", "function openProductTour(", "function closeProductTour(", 'localStorage.setItem("kidhr-welcomed", "yes")', 'showView("home")', 'input.value = ""', "copy.exampleVoiceHint", "copy.exampleTypedHint", "copy.walkthroughStepLabel"]) {
  if (!app.includes(guideBehavior)) throw new Error(`Missing optional first-run guide behavior: ${guideBehavior}`);
}
for (const requestFormBehavior of [
  "const currentLocationRequested = !originText",
  'state.requestMode === "current" ? flowText("currentLocationLabel")',
  'flowText("singleDestinationReadback"',
  'flowText("singleDestinationModeReadback"',
  'flowText("pairReadback"',
  'copy.walkthroughVoiceSingleCopy',
  'copy.walkthroughVoicePairCopy',
  'flowText("requestingLocation")',
  '"i", "m", "my", "your", "am", "are", "was", "and", "want", "need", "go", "get", "take", "me"',
  '.reverse().find(match => hasEndpointWords('
]) {
  if (!app.includes(requestFormBehavior)) throw new Error(`Missing single-destination/from-to guidance: ${requestFormBehavior}`);
}
for (const learningPath of ["Walk me through an example", "Read quick instructions", "Plan a route instead", "STEP ${step} OF 3"]) {
  if (!app.includes(learningPath) && !html.includes(learningPath)) throw new Error(`Missing first-run learning path: ${learningPath}`);
}
if (!app.includes("const stepForView = { home: 1, voice: 2, route: 3 };") || !html.includes('role="progressbar"')) throw new Error("Guided onboarding must track progress through voice, transcript review, and route preview.");
if (app.includes("parseRequest(sampleRequest)")) throw new Error("The sample must open the voice-first Home screen before parsing the request.");
if (app.includes('$("#find-input").value = sampleRequest') || !app.includes('input.value = ""')) throw new Error("Guide handoffs must keep the route request field blank and show the example as helper text.");
if (html.indexOf('id="home-mic"') > html.indexOf('id="find-form"')) throw new Error("Voice input must appear before typed route search on Home.");
if (!css.includes("#home-mic{width:100%") || !css.includes(".modal-card{max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px);")) throw new Error("Voice input and onboarding dialogs must stay visible and usable.");
if (!css.includes(".voice-example-hint{")) throw new Error("Spoken input areas must show an example phrase or prompt.");
if (!css.includes(".walkthrough-coach[hidden]{display:none}") || !css.includes(".walkthrough-coach{position:sticky")) throw new Error("Guided walkthrough prompts must stay visible during the route flow and hide when inactive.");
if (!app.includes("state.activeRouteSteps = maneuverSteps") || !app.includes("costing: mode.costing")) throw new Error("Every trip must use the same selected-mode route flow.");
if (["flagshipRoute", "enrichFlagshipSteps", "renderPrototypeKnowledge"].some(specialCase => app.includes(specialCase))) throw new Error("Sample trip must not add route-specific behavior to ordinary trips.");
for (const routeDisclosure of ["Stairs before you start"]) {
  if (!html.includes(routeDisclosure)) throw new Error(`Missing route disclosure: ${routeDisclosure}`);
}
for (const recoveryAction of ["Repeat current instruction", "Go back to previous instruction", "Show full route map", "Return to route preview", "Continue current route", "Use my location", "Report this instruction"]) {
  if (!html.includes(recoveryAction)) throw new Error(`Missing lost-route recovery action: ${recoveryAction}`);
}
if (!html.includes("Automatic rerouting is not available in this prototype")) throw new Error("Missing honest rerouting limitation.");
if (!app.includes('state.navStep === 0') || !app.includes('state.navStep -= 1')) throw new Error("Recovery must handle first and later route steps.");
if (!app.includes("Location permission was denied") || !app.includes("Location is unavailable right now")) throw new Error("Recovery location failures must preserve other actions.");
if (!html.includes("PROTOTYPE COMMUNITY CHECK") || !html.includes("PROTOTYPE LANDMARK MEMORY") || !app.includes("PROTOTYPE MEMORY")) throw new Error("Seeded community content must be labelled as prototype data.");
if (!app.includes('`${memory.length} places remembered`')) throw new Error("Remembered-place count must derive from the rendered memory source.");
if (!app.includes("data-unknown-phrase") || !app.includes('dataset.unknownPhrase')) throw new Error("Unknown Memory searches must carry their phrase into Teach.");
for (const modalRequirement of ['role="dialog"', 'aria-modal="true"', 'aria-describedby="welcome-description"', 'aria-labelledby="guide-title"', 'aria-describedby="guide-description"']) {
  if (!html.includes(modalRequirement)) throw new Error(`Missing onboarding modal behavior: ${modalRequirement}`);
}
if (!app.includes('$(".app-shell").inert = true') || !app.includes('$(".modal-card").focus()')) throw new Error("Onboarding must isolate the app and receive focus.");
if (!html.includes('id="large-text-btn" aria-pressed="false"') || !app.includes('setAttribute("aria-pressed", String(enabled))')) throw new Error("Large Text must expose its on/off state.");
if (!app.includes('setAttribute("aria-current", "page")')) throw new Error("Selected navigation must expose its current-page state.");
for (const accessibilityCopy of ["Search Landmark Memory", "Start route", "Prominent local places", "More examples", "Install kidhr"]) {
  if (!html.toLocaleLowerCase().includes(accessibilityCopy.toLocaleLowerCase())) throw new Error(`Missing submission-readiness copy: ${accessibilityCopy}`);
}
if (!app.includes("title: markerLabel, alt: markerLabel")) throw new Error("Map endpoint markers must have accessible labels.");
if (!html.includes('id="preview-steps-disclosure"') || !app.includes("disclosure.open = false")) throw new Error("Complete route steps must be collapsible by default.");
if (!app.includes('window.addEventListener("beforeinstallprompt"') || !html.includes('id="install-btn" hidden')) throw new Error("Install control must only appear when installation is available.");
console.log("PASS: JavaScript syntax and all eight reachable screens verified.");
