import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
const locales = await readFile(new URL("../locales.js", import.meta.url), "utf8");
const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
const catalog = await readFile(new URL("../amritsar-places.js", import.meta.url), "utf8");
const landmarkMemory = await readFile(new URL("../landmark-memory.js", import.meta.url), "utf8");

const parserContext = { window: {} };
const appPrelude = app.slice(0, app.indexOf("\nconst prompts ="));
runInNewContext(`${catalog}\n${appPrelude}\nwindow.findCatalogPlaceMentions = findCatalogPlaceMentions; window.findCatalogRouteEndpoints = findCatalogRouteEndpoints; window.normalizeSpokenBrandName = normalizeSpokenBrandName;`, parserContext);
const normalizeSpokenBrandName = parserContext.window.normalizeSpokenBrandName;
assert.equal(normalizeSpokenBrandName("Kidhr will find your route.", "en"), "app will find your route.");
assert.equal(normalizeSpokenBrandName("किद्धर आपका रास्ता खोजेगा।", "hi"), "ऐप आपका रास्ता खोजेगा।");
assert.equal(normalizeSpokenBrandName("ਕਿੱਧਰ ਤੁਹਾਡਾ ਰਸਤਾ ਲੱਭੇਗਾ।", "pa"), "ਐਪ ਤੁਹਾਡਾ ਰਸਤਾ ਲੱਭੇਗਾ।");
assert.equal(normalizeSpokenBrandName("Kidhr will find Kidhr Market.", "en", ["Kidhr Market"]), "app will find Kidhr Market.", "Spoken place names must stay unchanged.");
const exampleRequest = "guru nanak dev university se hare deewar tak jaake, baye mudu right lo, sidhar jao, is tarf mudo, pahadi ayegi, fir hall gate agaya";
const exampleEndpoints = parserContext.window.findCatalogRouteEndpoints(exampleRequest);
assert.ok(exampleEndpoints, "The full spoken example should resolve two route endpoints.");
assert.equal(exampleRequest.slice(exampleEndpoints.origin.start, exampleEndpoints.origin.end).toLocaleLowerCase(), "guru nanak dev university");
assert.equal(exampleEndpoints.origin.key, "guru nanak dev university");
assert.equal(exampleRequest.slice(exampleEndpoints.destination.start, exampleEndpoints.destination.end).toLocaleLowerCase(), "hall gate");
assert.equal(exampleEndpoints.destination.key, "hall gate");
const singleRequest = "please turn left at the red wall and then head to hall gate";
const singleEndpoints = parserContext.window.findCatalogRouteEndpoints(singleRequest);
assert.ok(singleEndpoints, "A full sentence with one known place should identify a destination.");
assert.equal(singleEndpoints.origin, null, "A single known place should use current location as the origin.");
assert.equal(singleRequest.slice(singleEndpoints.destination.start, singleEndpoints.destination.end).toLocaleLowerCase(), "hall gate");
const repeatedRequest = "Hall Gate is the stop, then return to Hall Gate";
const repeatedEndpoints = parserContext.window.findCatalogRouteEndpoints(repeatedRequest);
assert.equal(repeatedEndpoints.origin, null, "Repeated mentions of one known place should still use current location as the origin.");
assert.equal(repeatedEndpoints.destination.start, repeatedRequest.lastIndexOf("Hall Gate"));
if (!app.includes("const catalogEndpoints = hasPlaceOverrides ? null : findCatalogRouteEndpoints(text)") || !app.includes("const destinationMention = catalogEndpoints?.destination || null") || !app.includes("catalogEndpoints ? originMention ? text.slice(originMention.start, originMention.end) : \"\" : leadingFrom")) {
  throw new Error("Find route must use full-transcript matches for both single-destination and from-to requests.");
}
if (!app.includes('currentLocationRequested && destinationText ? "current"') || !app.includes('if (state.requestMode === "current")') || !app.includes("navigator.geolocation.getCurrentPosition")) {
  throw new Error("A single recognized destination must use the existing current-location route flow.");
}
const requiredScreens = ["home", "places", "voice", "route", "navigate", "contribute", "verify", "memory"];
const missing = requiredScreens.filter(screen => !html.includes(`data-screen="${screen}"`));
if (missing.length) throw new Error(`Missing screens: ${missing.join(", ")}`);
if (html.includes('data-view="voice"')) throw new Error("Voice review must not be a standalone navigation destination.");
if (!app.includes('const requestedView = location.hash.slice(1) || "home";') || !app.includes('const initialView = requestedView === "voice" ? "home" : requestedView;') || !app.includes("showView(initialView, requestedView !== initialView);")) {
  throw new Error("Initial navigation must return direct Voice & transcript links to Find a place.");
}
if (!app.includes('const navView = name === "voice" ? "home" : name;')) throw new Error("Voice review must remain part of the Find a place flow.");
for (const file of ["styles.css", "locales.js", "app.js", "landmark-memory.js", "manifest.webmanifest", "service-worker.js", "vercel.json", "speech_service.py", "requirements.txt", "Dockerfile.speech", "api/speech.py"]) {
  await readFile(new URL(`../${file}`, import.meta.url));
}
for (const state of ["idle", "listening", "processing", "ready", "denied", "unsupported", "error"]) {
  if (!`${html}\n${app}`.includes(state)) throw new Error(`Missing voice state: ${state}`);
}
for (const requiredVoiceCopy of ["Tap to speak", "Record again", "Type your request instead", "does not save raw audio", "Say something like “Darbar Sahib jaana hai” to start from your current location, or “Railway Station se Darbar Sahib kaise jaun?” to name both places."]) {
  if (!`${html}\n${app}`.includes(requiredVoiceCopy)) throw new Error(`Missing voice fallback copy: ${requiredVoiceCopy}`);
}
if (!app.includes("nextRecognition.continuous = false")) throw new Error("Primary voice flow must not listen continuously.");
if (!app.includes("Audio is unavailable. Keep following the readable instruction above.")) throw new Error("Missing navigation TTS fallback.");
for (const setting of ['id="speech-language-select"', 'id="text-language-select"', 'id="welcome-speech-language"', 'id="welcome-text-language"']) {
  if (!html.includes(setting)) throw new Error(`Missing independent language setting: ${setting}`);
}
for (const setting of ["speech-language-select", "text-language-select", "welcome-speech-language", "welcome-text-language"]) {
  const settingIndex = html.indexOf(`id="${setting}"`);
  const selectStart = html.lastIndexOf("<select", settingIndex);
  const selectEnd = html.indexOf("</select>", settingIndex);
  const optionOrder = [...html.slice(selectStart, selectEnd).matchAll(/<option value="(en|hi|pa)"/g)].map(match => match[1]).join(",");
  if (optionOrder !== "en,hi,pa") throw new Error(`${setting} must list English, Hindi, Punjabi in that order.`);
}
if (html.includes("Roman script") || html.includes("Native script") || html.includes('data-script=')) throw new Error("The script toggle must be removed.");
if (!html.includes('aria-label="App voice language"') || !html.includes('aria-label="App text language"')) throw new Error("Language settings must have distinct accessible names.");
if (!app.includes('localStorage.setItem("kidhr-text-lang", state.textLang)') || !app.includes('localStorage.setItem("kidhr-speech-lang", state.speechLang)')) throw new Error("Text and speech language preferences must persist independently.");
if (!app.includes("recognition.lang = preferredSpeechLanguage()") || !app.includes("nextRecognition.lang = preferredSpeechLanguage()")) throw new Error("Microphone recognition must follow the spoken language setting.");
if (!app.includes("const speechLanguage = state.speechLang") || !app.includes("const translatedMessage = translateUiText(String(message), speechLanguage)") || !app.includes("utterance.lang = speechLocale")) throw new Error("Spoken responses must use the independently selected speech language.");
if (!app.includes("language: routeLocale(state.textLang)") || !app.includes("language: routeLocale(state.speechLang)")) throw new Error("Visible route steps and spoken route steps must use their respective languages.");
if (!html.includes('<script src="/locales.js" defer></script>') || !/locales\.js/.test((await readFile(new URL("../service-worker.js", import.meta.url), "utf8")))) throw new Error("Translations must load in the app shell, including offline use.");
for (const requiredFlowCopy of ["नक्शे की सड़कों और रास्तों की जाँच हो रही है", "ਨਕਸ਼ੇ ਦੀਆਂ ਸੜਕਾਂ ਅਤੇ ਰਸਤਿਆਂ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ", "Map ki sadkein aur raaste jaanche ja rahe hain", "Map dian sadkan ate raah jaanche ja rahe han", "trustworthy translation was unavailable"]) {
  if (!app.includes(requiredFlowCopy)) throw new Error(`Missing multilingual route copy: ${requiredFlowCopy}`);
}
for (const mode of ["pedestrian", "bicycle", "motorcycle", "motor_scooter", "auto", "bus"]) {
  if (!html.includes(`data-travel-mode="${mode}"`) || !app.includes(`${mode}: {`) || !app.includes(`costing: "${mode}"`)) {
    throw new Error(`Missing selectable route mode: ${mode}`);
  }
}
if (!app.includes("costing: mode.costing") || !app.includes('if (!travelModes[state.travelMode])')) throw new Error("Route requests must use a selected travel mode.");
if (!app.includes('const initialTravelMode = "";') || !app.includes('localStorage.removeItem("kidhr-travel-mode")') || app.includes('localStorage.getItem("kidhr-travel-mode")') || app.includes('localStorage.setItem("kidhr-travel-mode"')) throw new Error("A fresh app visit must start without a persisted travel mode.");
if (!html.includes('id="route-time-label">Estimated time')) throw new Error("Route duration must be labelled as an estimate.");
if (!app.includes("function formatManeuverDistance(lengthKm)") || !app.includes("function localizedSpokenDistance(distance, language)") || !app.includes('spokenDetail: distance ? localizedSpokenDistance(distance, state.speechLang) : ""') || !app.includes('function navigationSpeechText(step)') || !app.includes('function expandDistanceUnitsForSpeech(text)')) {
  throw new Error("Navigation speech must spell out maneuver distance units.");
}
if (!app.includes('expandDistanceUnitsForSpeech(step.spokenTitle)') || !app.includes('const spokenInstruction = navigationSpeechText(step)')) throw new Error("Navigation audio must use its separately localized spoken instruction.");
if (!app.includes('spokenRequest = { ...request, language: routeLocale(state.speechLang) }')) throw new Error("Route audio must request spoken-language instructions separately when needed.");
if (!app.includes('formatRouteDuration(summary.time / 60)') || !app.includes('Math.max(1, Math.round(minutes))')) throw new Error("Route time calculations must continue converting estimated seconds to rounded minutes.");
if (!html.includes("Bus mode gives road directions, not transit schedules.")) throw new Error("Bus mode must be identified as road routing, not scheduled transit.");
if (!app.includes("speechSynthesis.getVoices()")) throw new Error("Browser TTS fallback must prefer a voice matching the selected language.");
if (!app.includes('return language === "pa" ? "pa-IN"')) throw new Error("Punjabi recognition must request the Punjabi India locale.");
if (!html.includes('id="walkthrough-completion"') || !html.includes('id="walkthrough-completion-copy"') || !app.includes('endGuidedWalkthrough({ restoreFocus: false, completed: true })') || !app.includes('showView("home")')) throw new Error("Completing the walkthrough must prompt the user from Find a place.");
if (!app.includes("You can speak Punjabi and Kidhr can understand your route request. This device can’t read Punjabi replies aloud.") || !css.includes("width:min(460px,calc(100vw - 28px))")) throw new Error("Punjabi speech notice must explain input support in a compact layout.");
if (!app.includes("function welcomeTitleForSpeechLanguage()") || !app.includes("onboardingCopy[state.speechLang]?.roman?.welcomeTitle") || !app.includes("state.welcomeStage === \"language\" ? welcomeTitleForSpeechLanguage()")) throw new Error("The first-run welcome heading must follow the selected spoken language.");
if (!app.includes('localStorage.removeItem("kidhr-welcomed")') || app.includes('localStorage.getItem("kidhr-welcomed")') || app.includes('localStorage.setItem("kidhr-welcomed"') || !app.includes('$("#welcome").hidden = false;')) throw new Error("The welcome flow must appear on every fresh site load without clearing language preferences.");
if (!app.includes('fetch("/api/speech"') || !app.includes("activeSpokenRequestController") || !app.includes("activeSpokenAudio")) throw new Error("Spoken replies must use the same-origin speech endpoint with request cancellation.");
if (!app.includes("normalizeSpokenBrandName(translatedMessage, speechLanguage, spokenPlaceNamesForSpeech())")) throw new Error("Product-name substitution must happen before either speech engine receives text.");
const punjabiSpeechBranch = app.indexOf('if (speechLanguage === "pa") {');
const speechEndpointCall = app.indexOf('fetch("/api/speech"');
if (punjabiSpeechBranch < 0 || speechEndpointCall < 0 || punjabiSpeechBranch > speechEndpointCall || !app.includes("speakWithBrowser(spokenMessage, speechLanguage, speechLocale")) throw new Error("Punjabi speech must use browser/device speech synthesis before the online speech endpoint.");
if (["playGooglePunjabiSpeech", "googlePunjabiSpeechUrl", 'client: "tw-ob"', "translate.google.com/translate_tts"].some(token => app.includes(token))) throw new Error("Punjabi speech must not call Google's online speech service.");
const speechService = await readFile(new URL("../speech_service.py", import.meta.url), "utf8");
if (speechService.includes('"pa":') || !speechService.includes('"hi": "hi-IN-SwaraNeural"') || !speechService.includes('"en": "en-IN-NeerjaNeural"')) throw new Error("The no-key speech endpoint must only map English and Hindi to neural voices.");
if (!vercel.rewrites?.some(rule => rule.source === "/((?!api/).*)" && rule.destination === "/index.html")) throw new Error("The Vercel SPA rewrite must leave API functions reachable.");
if (!html.includes("kidhr does not save raw audio.") || ["English and Hindi reply text use kidhr's Edge TTS endpoint", "Punjabi speech uses a matching browser or device voice", "Kidhr does not call an online TTS service for Punjabi"].some(detail => html.includes(detail))) throw new Error("The voice privacy notice should only say that raw audio is not saved.");
if (!app.includes('$(".app-shell").hidden = true;') || !app.includes('$(".app-shell").hidden = false;') || !app.includes("function startGuidedWalkthrough() {\n  prepareVoiceHandoff({ guided: true });")) throw new Error("First-run setup must hide the app shell and then enter the existing guided walkthrough flow.");
for (const alias of ["Amritsar Junction", "Railway Station", "Darbar Sahib", "Golden Temple"]) {
  if (!`${app}\n${catalog}\n${landmarkMemory}`.includes(alias)) throw new Error(`Missing canonical place alias: ${alias}`);
}
const memoryContext = { window: {} };
runInNewContext(landmarkMemory, memoryContext);
assert.equal(memoryContext.window.KIDHR_LANDMARK_MEMORY.length, 12, "Landmark Memory should contain the six reviewed existing relationships and six additional entries.");
for (const entry of memoryContext.window.KIDHR_LANDMARK_MEMORY) {
  assert.ok(entry.relation && entry.was && entry.now && entry.note, "Every Landmark Memory entry needs a relationship, source name, destination, and explanation.");
  assert.ok(Array.isArray(entry.sources) && entry.sources.length, `Landmark Memory entry needs at least one source: ${entry.was}`);
  assert.ok(entry.sources.every(source => source.url.startsWith("https://") && source.label), `Landmark Memory sources need HTTPS links and labels: ${entry.was}`);
}
if (!html.includes('id="guide-example-copy">Say something like:') || !html.includes('id="guide-example-utterance">“Railway Station se Partition Museum kaise jaun?”')) throw new Error("The quick guide must introduce its natural spoken route example.");
for (const guideElement of ['id="welcome-choice-step"', 'id="welcome-tour-button"', 'id="welcome-read-button"', 'id="product-tour"', 'id="open-guide"', 'id="guide-sample"', 'id="guide-plan"', 'id="guide-close"', 'id="walkthrough-coach"', 'id="walkthrough-progress"', 'id="walkthrough-exit"', 'id="walkthrough-finish"', 'id="home-mic"', 'id="home-voice-example"', 'id="transcript-voice-example"', 'id="find-form"']) {
  if (!html.includes(guideElement)) throw new Error(`Missing optional first-run guide element: ${guideElement}`);
}
for (const guideBehavior of ["function startGuideExample()", "function startGuidedWalkthrough()", "function prepareVoiceHandoff(", 'parseRequest("", { announce: false, navigate: false })', "function renderWalkthrough(viewName)", "function endGuidedWalkthrough(", "function openProductTour(", "function closeProductTour(", "function finishWelcome()", 'showView("home")', 'input.value = ""', "copy.exampleVoiceHint", "copy.exampleTypedHint", "copy.walkthroughStepLabel"]) {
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
if (!html.includes("PROTOTYPE COMMUNITY CHECK") || !html.includes("TEAM-MAINTAINED PROTOTYPE MEMORY") || !app.includes("TEAM-MAINTAINED MEMORY") || !landmarkMemory.includes("Maintainer-curated")) throw new Error("Community contributions and maintainer-owned Memory data must be clearly labelled as prototypes and team-curated data.");
if (!html.includes('id="claims-list"') || !app.includes("function renderClaims()") || !app.includes("claims.map(claim =>")) throw new Error("Verify must render every saved route contribution.");
if (!app.includes('return JSON.parse(localStorage.getItem("kidhr-claims") || "[]");') || app.includes("seed-hall-katra")) throw new Error("Verify must start empty and use submitted route contributions only.");
if (!html.includes("Routes you submit appear in Verify") || !html.includes("Real community reviews need active, signed-in users") || !html.includes("Real verification needs active, independent users with sign-ins")) throw new Error("Teach and Verify must clearly disclose the local prototype review flow and production requirements.");
if (!html.includes("Prototype review simulation") || !app.includes("function getClaimReviewSummary(review)") || !app.includes('leaders.length !== 1 ? "unverified" : leaders[0]') || app.includes("You cannot verify your own route")) throw new Error("Prototype reviewers must be able to review any saved route and derive its status from the leading review count.");
for (const vote of ["incorrect", "maybe", "verified"]) {
  if (!app.includes(`data-vote="${vote}"`)) throw new Error(`Missing prototype review choice: ${vote}`);
}
if (!app.includes("function deleteClaim(claimId)") || !app.includes('localStorage.removeItem("kidhr-claims")') || !app.includes("delete reviews[claimId]") || !app.includes('class="delete-claim"')) throw new Error("Verify cards must delete the local route and its saved review.");
for (const statusStyle of [".claim-status.unverified{", ".claim-status.incorrect{", ".claim-status.maybe{", ".claim-status.verified{"]) {
  if (!css.includes(statusStyle)) throw new Error(`Missing prototype review status styling: ${statusStyle}`);
}
const reviewSummaryStart = app.indexOf("const reviewStatusLabels =");
const reviewSummaryEnd = app.indexOf("function deleteClaim(", reviewSummaryStart);
if (reviewSummaryStart < 0 || reviewSummaryEnd < 0) throw new Error("Missing prototype review summary logic.");
const reviewContext = { window: {} };
runInNewContext(`${app.slice(reviewSummaryStart, reviewSummaryEnd)}\nwindow.getClaimReviewSummary = getClaimReviewSummary;`, reviewContext);
for (const [review, expected] of [
  [null, { counts: { incorrect: 0, maybe: 0, verified: 0 }, status: "unverified" }],
  [{ vote: "incorrect" }, { counts: { incorrect: 1, maybe: 0, verified: 0 }, status: "incorrect" }],
  [{ vote: "maybe" }, { counts: { incorrect: 0, maybe: 1, verified: 0 }, status: "maybe" }],
  [{ vote: "verified" }, { counts: { incorrect: 0, maybe: 0, verified: 1 }, status: "verified" }],
  [{ vote: "yes" }, { counts: { incorrect: 0, maybe: 0, verified: 1 }, status: "verified" }]
]) {
  assert.equal(JSON.stringify(reviewContext.window.getClaimReviewSummary(review)), JSON.stringify(expected), "Review choice should set the matching count and card status.");
}
const contributeScreen = html.slice(html.indexOf('data-screen="contribute"'), html.indexOf('data-screen="verify"'));
for (const sample of ["e.g. Hall Gate", "e.g. Katra Ahluwalia", "Try describing a turn:", "Hall Gate <span>······</span> Your place"]) {
  if (contributeScreen.includes(sample)) throw new Error("Teach a route must not contain route examples: " + sample);
}
if (html.includes('class="sidebar-note"') || html.includes('id="community-count"') || html.includes('id="large-text-btn"') || app.includes('kidhr-large-text') || css.includes("body.large-text")) throw new Error("Removed sidebar extras must not remain in the app.");
if (!html.includes('data-view="memory"') || !html.includes('data-screen="memory"')) throw new Error("Landmark Memory navigation and page must remain available.");
if (!app.includes("data-unknown-phrase") || !app.includes('dataset.unknownPhrase')) throw new Error("Unknown Memory searches must carry their phrase into Teach.");
for (const modalRequirement of ['role="dialog"', 'aria-modal="true"', 'aria-describedby="welcome-description"', 'aria-labelledby="guide-title"', 'aria-describedby="guide-description"']) {
  if (!html.includes(modalRequirement)) throw new Error(`Missing onboarding modal behavior: ${modalRequirement}`);
}
if (!app.includes('$(".app-shell").inert = true') || !app.includes('$(".modal-card").focus()')) throw new Error("Onboarding must isolate the app and receive focus.");
if (!app.includes('setAttribute("aria-current", "page")')) throw new Error("Selected navigation must expose its current-page state.");
for (const accessibilityCopy of ["Search Landmark Memory", "Start route", "Prominent local places", "More examples", "Install kidhr"]) {
  if (!html.toLocaleLowerCase().includes(accessibilityCopy.toLocaleLowerCase())) throw new Error(`Missing submission-readiness copy: ${accessibilityCopy}`);
}
if (!app.includes("title: markerLabel, alt: markerLabel")) throw new Error("Map endpoint markers must have accessible labels.");
if (!html.includes('id="preview-steps-disclosure"') || !app.includes("disclosure.open = false")) throw new Error("Complete route steps must be collapsible by default.");
if (!app.includes('window.addEventListener("beforeinstallprompt"') || !html.includes('id="install-btn" hidden')) throw new Error("Install control must only appear when installation is available.");
console.log("PASS: JavaScript syntax, place extraction, prototype review counts and statuses, deletion, and all eight reachable screens verified.");
