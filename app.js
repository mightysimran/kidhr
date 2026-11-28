const places = [
  { name: "Harmandir Sahib", alias: "Darbar Sahib · Golden Temple · स्वर्ण मंदिर · गोल्डन टेंपल · दरबार साहिब · ਹਰਿਮੰਦਰ ਸਾਹਿਬ · ਦਰਬਾਰ ਸਾਹਿਬ · ਸੁਨਹਿਰੀ ਮੰਦਰ · ਗੋਲਡਨ ਟੈਂਪਲ", icon: "ੴ", lat: 31.6200, lng: 74.8765 },
  { name: "Jallianwala Bagh", alias: "Jallianwala wala bagh · जलियांवाला बाग · जालियांवाला बाग · ਜਲ੍ਹਿਆਂਵਾਲਾ ਬਾਗ", icon: "J", lat: 31.6206, lng: 74.8806 },
  { name: "Hall Gate", alias: "Gandhi Gate · हॉल गेट · गांधी गेट · ਹਾਲ ਗੇਟ · ਗਾਂਧੀ ਗੇਟ", icon: "H", lat: 31.6288, lng: 74.8727 },
  { name: "Amritsar Railway Station", alias: "Railway station · रेलवे स्टेशन · अमृतसर रेलवे स्टेशन · ਰੇਲਵੇ ਸਟੇਸ਼ਨ · ਅੰਮ੍ਰਿਤਸਰ ਰੇਲਵੇ ਸਟੇਸ਼ਨ", icon: "R", lat: 31.6338, lng: 74.8673 },
  { name: "Akal Takht", alias: "Sri Akal Takht Sahib · अकाल तख्त · श्री अकाल तख्त साहिब · ਅਕਾਲ ਤਖ਼ਤ · ਸ੍ਰੀ ਅਕਾਲ ਤਖ਼ਤ ਸਾਹਿਬ", icon: "A", lat: 31.6196, lng: 74.8760 },
  { name: "Partition Museum", alias: "Town Hall museum · विभाजन संग्रहालय · टाउन हॉल संग्रहालय · ਵੰਡ ਅਜਾਇਬ ਘਰ · ਟਾਊਨ ਹਾਲ ਅਜਾਇਬ ਘਰ", icon: "P", lat: 31.6254, lng: 74.8794 },
  { name: "Durgiana Temple", alias: "Durgiana Mandir · दुर्गियाना मंदिर · ਦੁਰਗਿਆਣਾ ਮੰਦਰ", icon: "D", lat: 31.6294, lng: 74.8661 }
];

const prompts = [
  "Railway station ton Darbar Sahib",
  "Hall Gate se Jallianwala Bagh",
  "Town Hall museum kidhar hai?",
  "Darbar Sahib de kol langar hall",
  "Bus stand ton Hall Bazaar",
  "Durgiana Mandir tak paidal",
  "Akal Takht Sahib jana hai",
  "Hall Gate ke andar purani market",
  "Golden Temple from railway station",
  "Jallianwala Bagh de pichhe wali gali",
  "Katra Ahluwalia market",
  "Partition Museum se Darbar Sahib",
  "रेलवे स्टेशन से दरबार साहिब",
  "हॉल गेट से जलियांवाला बाग",
  "ਰੇਲਵੇ ਸਟੇਸ਼ਨ ਤੋਂ ਦਰਬਾਰ ਸਾਹਿਬ",
  "ਹਾਲ ਗੇਟ ਤੋਂ ਜਲ੍ਹਿਆਂਵਾਲਾ ਬਾਗ"
];

const memory = [
  { type: "LOCAL NAME", was: "Darbar Sahib", now: "Harmandir Sahib", note: "A widely used local and devotional name for the present mapped place." },
  { type: "ALSO CALLED", was: "Golden Temple", now: "Harmandir Sahib", note: "English name commonly used by visitors." },
  { type: "OLD NAME", was: "Gandhi Gate", now: "Hall Gate", note: "The historic gateway is still commonly described with both names." },
  { type: "LOCAL REFERENCE", was: "Town Hall", now: "Partition Museum", note: "The museum is located in Amritsar's historic Town Hall complex." },
  { type: "LOCAL NAME", was: "Station", now: "Amritsar Junction", note: "Locals often shorten the railway station name in spoken directions." },
  { type: "NEARBY REFERENCE", was: "Jallianwala wala bagh", now: "Jallianwala Bagh", note: "Colloquial phrasing connected to the current mapped memorial." }
];

const routeSteps = [
  { title: "Walk towards Hall Gate", detail: "Continue on the mapped walking route for about 450 metres." },
  { title: "Pass through Hall Gate", detail: "Enter the old city and continue towards Hall Bazaar." },
  { title: "Continue along Hall Bazaar", detail: "Stay on the pedestrian route through the market." },
  { title: "Follow signs for Heritage Street", detail: "Continue towards Jallianwala Bagh and the pedestrian plaza." },
  { title: "Arrive near Darbar Sahib", detail: "Use the signed public entrance shown on the mapped route." }
];
const GEOCODER_SEARCH_ENDPOINT = "https://nominatim.openstreetmap.org/search";
const PAUSED_NAVIGATION_KEY = "kidhr-paused-navigation";

const copy = {
  en: { confirm: "Railway Station to Darbar Sahib on foot. Is that right?", found: "I found the route. Shall we start?", saved: "Thank you. Local people can now verify it.", review: "Your review is saved.", listen: "Listening. Release when you finish." },
  hi: { confirm: "रेलवे स्टेशन से दरबार साहिब तक पैदल रास्ता ढूँढूँ?", found: "रास्ता मिल गया। शुरू करूँ?", saved: "शुक्रिया। अब स्थानीय लोग इसे सत्यापित कर सकते हैं।", review: "आपकी समीक्षा सेव हो गई।", listen: "सुन रहा हूँ। बोलकर बटन छोड़ें।" },
  pa: { confirm: "ਰੇਲਵੇ ਸਟੇਸ਼ਨ ਤੋਂ ਦਰਬਾਰ ਸਾਹਿਬ ਤੱਕ ਪੈਦਲ ਰਸਤਾ ਲੱਭਾਂ?", found: "ਰਸਤਾ ਮਿਲ ਗਿਆ। ਸ਼ੁਰੂ ਕਰਾਂ?", saved: "ਸ਼ੁਕਰੀਆ। ਹੁਣ ਸਥਾਨਕ ਲੋਕ ਇਸਦੀ ਪੁਸ਼ਟੀ ਕਰ ਸਕਦੇ ਹਨ।", review: "ਤੁਹਾਡੀ ਸਮੀਖਿਆ ਸੇਵ ਹੋ ਗਈ।", listen: "ਸੁਣ ਰਿਹਾ ਹਾਂ। ਬੋਲ ਕੇ ਬਟਨ ਛੱਡੋ।" }
};

const state = {
  lang: localStorage.getItem("kidhr-lang") || "en",
  script: localStorage.getItem("kidhr-script") || "roman",
  routeGeometry: null,
  routeOrigin: null,
  routeDestination: null,
  routeAvailable: false,
  routeRequestId: 0,
  originQuery: "",
  destinationQuery: "",
  originContext: "",
  destinationContext: "",
  requestText: "",
  originRange: null,
  destinationRange: null,
  originCandidates: [],
  destinationCandidates: [],
  originNeedsConfirmation: false,
  destinationNeedsConfirmation: false,
  activeRouteSteps: [],
  navigationSteps: [],
  routeInstructionLanguage: "en-US",
  geocodeCache: new Map(),
  lastGeocodeAt: 0,
  maps: {},
  navStep: 0,
  navigationStatus: "idle",
  requestMode: "curated",
  editingEndpoint: null,
  deferredInstall: null,
  deviceUser: localStorage.getItem("kidhr-user") || crypto.randomUUID()
};
localStorage.setItem("kidhr-user", state.deviceUser);

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("show"), 2800);
}

function clearToast() {
  clearTimeout(toast.timer);
  const element = $("#toast");
  element.textContent = "";
  element.classList.remove("show");
}

function setFieldError(input, error, message = "") {
  input.setAttribute("aria-invalid", String(Boolean(message)));
  error.textContent = message;
  error.hidden = !message;
}

function setRouteActions({ canStart = false, canShare = false, reason = "" } = {}) {
  $("#start-navigation").disabled = !canStart;
  $("#share-route").disabled = !canShare;
  $("#route-action-help").textContent = reason || (canStart
    ? "Route steps and sharing are available."
    : canShare ? "The mapped route can be shared, but route steps are unavailable." : "A mapped route must load before these actions are available.");
}

function speak(message, language = state.lang === "pa" ? "pa-IN" : state.lang === "hi" ? "hi-IN" : "en-IN", onError, onEnd) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    onError?.();
    return false;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = language;
  utterance.onerror = event => {
    if (event.error !== "canceled" && event.error !== "interrupted") onError?.();
  };
  utterance.onend = () => onEnd?.();
  try {
    speechSynthesis.speak(utterance);
    return true;
  } catch (_) {
    onError?.();
    return false;
  }
}

function showView(name, updateHash = true) {
  clearToast();
  $("#navigation-announcement").textContent = "";
  if (name !== "navigate" && state.navigationStatus === "arrived") state.navigationStatus = "idle";
  $$(".view").forEach(view => view.classList.toggle("active", view.dataset.screen === name));
  $$('[data-view]').forEach(button => button.classList.toggle("active", button.dataset.view === name));
  if (updateHash) history.replaceState(null, "", `#${name}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "route") setTimeout(() => initMap("route-map"), 40);
  if (name === "navigate") {
    renderNavigation();
    if (state.navigationStatus === "active") setTimeout(() => initMap("nav-map"), 40);
  }
}

function renderStaticData() {
  $("#nearby-list").innerHTML = places.slice(0, 4).map(place => `<button class="place-item" data-place="${place.name}"><span class="place-icon">${place.icon}</span><span><strong>${place.name}</strong><small>${place.alias}</small></span><span>›</span></button>`).join("");
  $("#prompt-grid").innerHTML = prompts.map(prompt => `<button class="prompt-chip">“${prompt}”</button>`).join("");
  $("#preview-steps").innerHTML = routeSteps.map(step => `<li><span><strong>${step.title}</strong><small>${step.detail}</small></span></li>`).join("");
  renderMemory(memory);
}

function renderMemory(items) {
  $("#memory-grid").innerHTML = items.length
    ? items.map(item => `<article class="memory-card"><span class="memory-type">${item.type}</span><h2>${item.was}</h2><span>was / is known as</span><div class="now"><span>⌖</span><strong>${item.now}</strong></div><p>${item.note}</p></article>`).join("")
    : '<article class="memory-card"><span class="memory-type">NO MATCH YET</span><h2>Try another local name</h2><p>Your search is still in the box. You can also teach this place from the Teach screen.</p><button class="btn primary" data-view="contribute">Add this place</button></article>';
}

function requestReadback() {
  const origin = state.requestMode === "current"
    ? state.lang === "hi" ? (state.script === "native" ? "मेरी मौजूदा जगह" : "meri jagah") : state.lang === "pa" ? (state.script === "native" ? "ਮੇਰੀ ਮੌਜੂਦਾ ਥਾਂ" : "meri maujooda thaan") : "my current location"
    : state.originQuery || "My location";
  const destination = state.destinationQuery || "your destination";
  const lang = state.lang;
  if (state.requestMode === "unknown") {
    if (!state.requestText) return copy[lang].confirm;
    if (state.script === "native" && lang === "hi") return `मैंने “${state.requestText}” सुना। क्या इसे खोजूँ?`;
    if (state.script === "native" && lang === "pa") return `ਮੈਂ “${state.requestText}” ਸੁਣਿਆ। ਕੀ ਇਸਨੂੰ ਲੱਭਾਂ?`;
    if (lang === "hi") return `Maine suna “${state.requestText}”. Kya ise dhoondhun?`;
    if (lang === "pa") return `Main suneya “${state.requestText}”. Ki isnu labhan?`;
    return `I heard “${state.requestText}”. Should I look for this place?`;
  }
  if (state.requestMode === "unavailable") {
    const found = endpointLabel(state.routeDestination, "destination") || destination;
    if (state.script === "native" && lang === "hi") return `${found} मिला। पैदल रास्ता खोजने के लिए शुरुआती जगह भी बताइए।`;
    if (state.script === "native" && lang === "pa") return `${found} ਮਿਲਿਆ। ਪੈਦਲ ਰਸਤਾ ਲੱਭਣ ਲਈ ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਵੀ ਦੱਸੋ।`;
    if (lang === "hi") return `${found} mil gaya. Paidal raasta dhoondhne ke liye shuruaati jagah bhi batayein.`;
    if (lang === "pa") return `${found} mil gaya. Paidal raah layi shuruaati thaan vi daso.`;
    return `I found ${found}. Tell me the starting place to find a walking route.`;
  }
  if (state.script === "native" && lang === "hi") return `क्या ${origin} से ${destination} तक पैदल रास्ता ढूँढूँ?`;
  if (state.script === "native" && lang === "pa") return `${origin} ਤੋਂ ${destination} ਤੱਕ ਪੈਦਲ ਰਸਤਾ ਲੱਭਾਂ?`;
  if (lang === "pa") return `${origin} ton ${destination} tak paidal raah labhan?`;
  if (lang === "hi") return `${origin} se ${destination} tak paidal raasta dhoondhun?`;
  return `Walk from ${origin} to ${destination}. Is that right?`;
}

function refreshReadback(shouldSpeak = false) {
  const readback = requestReadback();
  $("#readback").textContent = readback;
  if (shouldSpeak) speak(readback);
  return readback;
}

function syncTranscriptEdit() {
  const editedRequest = $("#transcript").value.trim();
  if (!state.requestText || !editedRequest || editedRequest === state.requestText) return false;
  $("#find-input").value = editedRequest;
  parseRequest(editedRequest, { announce: false });
  return true;
}

function endpointLabel(place, side) {
  const query = side === "origin" ? state.originQuery : state.destinationQuery;
  if (!place) return query || (side === "origin" ? "Starting point" : "Destination");
  const context = side === "origin" ? state.originContext : state.destinationContext;
  return `${place.name}${context ? ` · ${context}` : ""}`;
}

function parseRequest(query, { announce = true, navigate = true } = {}) {
  state.routeRequestId += 1;
  $("#place-choices").replaceChildren();
  const text = query.trim();
  const leadingFrom = text.match(/^from\s+(.+?)\s+(?:to|ton)\s+(.+)$/i);
  const fromPhrase = text.match(/^(.+?)\s+from\s+(.+)$/i);
  const split = text.match(/\s+(?:ton|to|se|से|ਤੋਂ)\s+/iu);
  const originText = leadingFrom ? leadingFrom[1].trim() : fromPhrase ? fromPhrase[2].trim() : split ? text.slice(0, split.index).trim() : "";
  const destinationText = leadingFrom ? leadingFrom[2].trim() : fromPhrase ? fromPhrase[1].trim() : split ? text.slice(split.index + split[0].length).trim() : text;
  const originStart = leadingFrom ? text.indexOf(leadingFrom[1]) : fromPhrase ? text.lastIndexOf(originText) : split ? 0 : -1;
  const destinationStart = leadingFrom ? text.lastIndexOf(destinationText) : fromPhrase ? 0 : split ? split.index + split[0].length : 0;
  const matchPlace = value => {
    const normalize = input => input.toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
    const normalized = normalize(value);
    const matches = places.flatMap(place => [place.name, ...place.alias.split("·").map(alias => alias.trim())]
      .map(alias => ({ place, alias, key: normalize(alias) })))
      .filter(({ key }) => key && ` ${normalized} `.includes(` ${key} `));
    const uniquePlaces = [...new Map(matches.map(match => [match.place.name, match.place])).values()];
    const longest = matches.sort((a, b) => b.key.length - a.key.length)[0];
    const context = longest ? ` ${normalized} `.replace(` ${longest.key} `, " ").replace(/\s+/g, " ").trim() : "";
    const routeFiller = new Set([
      "sri", "shri", "sahib", "ji", "tak", "paidal", "walking", "walk", "raasta", "rasta", "jana", "jaana", "hai", "kidhar", "where", "is", "it", "please",
      "तक", "पैदल", "कृपया", "कहाँ", "है", "जी", "साहिब", "श्री",
      "ਤੱਕ", "ਤਕ", "ਪੈਦਲ", "ਕਿਰਪਾ", "ਕਿੱਥੇ", "ਹੈ", "ਜੀ", "ਸਾਹਿਬ", "ਸ੍ਰੀ"
    ]);
    const meaningfulContext = context.split(" ").filter(word => !routeFiller.has(word)).join(" ").trim();
    if (uniquePlaces.length > 1) return { candidates: uniquePlaces, context: "", needsConfirmation: true };
    return { candidates: meaningfulContext ? [] : uniquePlaces, context: meaningfulContext ? context : "", needsConfirmation: Boolean(meaningfulContext) };
  };
  const originMatch = originText ? matchPlace(originText) : { candidates: [], context: "", needsConfirmation: false };
  const destinationMatch = matchPlace(destinationText);
  const originPlace = originMatch.candidates.length === 1 ? originMatch.candidates[0] : null;
  const destinationPlace = destinationMatch.candidates.length === 1 ? destinationMatch.candidates[0] : null;
  const currentLocationRequested = !originText || ["my location", "current location", "current position", "मेरी लोकेशन", "मेरा वर्तमान स्थान", "मेरी जगह", "ਮੇਰੀ ਲੋਕੇਸ਼ਨ", "ਮੇਰੀ ਮੌਜੂਦਾ ਥਾਂ", "ਮੇਰੀ ਜਗ੍ਹਾ"].includes(originText.toLocaleLowerCase());
  state.routeOrigin = originPlace;
  state.routeDestination = destinationPlace;
  state.originQuery = currentLocationRequested ? "My location" : originText;
  state.destinationQuery = destinationText;
  state.originContext = originMatch.context;
  state.destinationContext = destinationMatch.context;
  state.requestText = text;
  state.originRange = originStart >= 0 && originText ? [originStart, originStart + originText.length] : null;
  state.destinationRange = [destinationStart, destinationStart + destinationText.length];
  state.originCandidates = currentLocationRequested ? [] : originMatch.candidates;
  state.destinationCandidates = destinationMatch.candidates;
  state.originNeedsConfirmation = !currentLocationRequested && originMatch.needsConfirmation;
  state.destinationNeedsConfirmation = destinationMatch.needsConfirmation;
  state.routeAvailable = Boolean(originPlace && destinationPlace && originPlace !== destinationPlace);
  state.routeGeometry = null;
  state.activeRouteSteps = [];
  Object.values(state.maps).forEach(syncRouteMap);
  state.requestMode = state.routeAvailable ? "mapped" : currentLocationRequested && destinationText ? "current" : originText && destinationText ? "lookup" : originPlace || destinationPlace ? "unavailable" : "unknown";
  const origin = originPlace?.name || (originText || "Your starting point is not identified");
  const destination = destinationPlace?.name || destinationText || "Destination not identified";
  $("#transcript").value = text;
  $("#origin-value").textContent = originPlace ? endpointLabel(originPlace, "origin") : origin;
  $("#destination-value").textContent = destinationPlace ? endpointLabel(destinationPlace, "destination") : destination;
  const aliasTitle = $(".alias-note strong");
  const aliasCopy = $(".alias-note span");
  if (state.requestMode === "mapped") {
    aliasTitle.textContent = "Places matched";
    aliasCopy.textContent = "Both endpoints are mapped. I’ll request a pedestrian route between these pins.";
    refreshReadback();
    $("#confirm-route").textContent = "Haan, yahi hai";
    $("#voice-state").textContent = "Ready to confirm";
  } else if (state.requestMode === "lookup") {
    aliasTitle.textContent = "Searching the map if needed";
    aliasCopy.textContent = "Known local names are matched first. Other endpoint names will be searched in OpenStreetMap.";
    refreshReadback();
    $("#confirm-route").textContent = "Search map and route";
    $("#voice-state").textContent = "Searching map";
  } else if (state.requestMode === "current") {
    aliasTitle.textContent = "Starting from your location";
    aliasCopy.textContent = "Your location is requested only after you confirm this route.";
    refreshReadback();
    $("#confirm-route").textContent = "Use my location";
    $("#voice-state").textContent = destinationPlace ? "Ready to confirm" : "Searching map";
  } else if (state.requestMode === "unavailable") {
    aliasTitle.textContent = "Place matched";
    aliasCopy.textContent = "I found one place, but need both a start and destination to calculate a route.";
    refreshReadback();
    $("#confirm-route").textContent = "Edit request";
    $("#voice-state").textContent = "Place not recognised";
  } else {
    aliasTitle.textContent = "Place not matched yet";
    aliasCopy.textContent = "Your words are preserved. Try another name or teach this route to the community.";
    refreshReadback();
    $("#confirm-route").textContent = "Teach this route";
    $("#voice-state").textContent = "Place not recognised";
  }
  if (navigate) showView("voice");
  if (announce) speak($("#readback").textContent);
}

async function geocodeEndpoint(query, requestId) {
  const key = query.toLocaleLowerCase().trim();
  if (state.geocodeCache.has(key)) return state.geocodeCache.get(key);
  const wait = Math.max(0, 1100 - (Date.now() - state.lastGeocodeAt));
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
  if (requestId !== state.routeRequestId) return [];
  state.lastGeocodeAt = Date.now();
  const params = new URLSearchParams({
    q: `${query}, Amritsar, Punjab, India`,
    format: "jsonv2",
    limit: "5",
    countrycodes: "in",
    viewbox: "74.70,31.80,75.02,31.50",
    bounded: "1"
  });
  const response = await fetch(`${GEOCODER_SEARCH_ENDPOINT}?${params}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Place search is unavailable");
  const results = await response.json();
  const placesFound = results.map(result => ({
    name: result.name || result.display_name.split(",")[0],
    alias: result.display_name,
    lat: Number(result.lat),
    lng: Number(result.lon),
    source: "OpenStreetMap"
  })).filter(place => Number.isFinite(place.lat) && Number.isFinite(place.lng));
  state.geocodeCache.set(key, placesFound);
  return placesFound;
}

function renderPlaceChoices() {
  const container = $("#place-choices");
  container.replaceChildren();
  const ambiguous = [
    { key: "origin", label: "Starting point", candidates: state.originCandidates, needsConfirmation: state.originNeedsConfirmation },
    { key: "destination", label: "Destination", candidates: state.destinationCandidates, needsConfirmation: state.destinationNeedsConfirmation }
  ].filter(item => item.candidates.length > 1 || item.needsConfirmation);
  if (!ambiguous.length) return;
  const heading = document.createElement("strong");
  heading.textContent = "Confirm the matching place";
  container.append(heading);
  ambiguous.forEach(item => {
    const label = document.createElement("p");
    label.textContent = item.needsConfirmation ? `Confirm ${item.label.toLowerCase()} for the full request` : item.label;
    container.append(label);
    item.candidates.forEach((place, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "place-choice";
      button.dataset.endpoint = item.key;
      button.dataset.candidate = String(index);
      button.textContent = `${place.name} · ${place.alias}`;
      container.append(button);
    });
  });
}

function addRouteAction(label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn secondary";
  button.textContent = label;
  button.addEventListener("click", action);
  $("#place-choices").append(button);
}

function renderRouteSteps(steps) {
  const list = $("#preview-steps");
  list.replaceChildren();
  steps.forEach(step => {
    const item = document.createElement("li");
    const content = document.createElement("span");
    const title = document.createElement("strong");
    const detail = document.createElement("small");
    title.textContent = step.title;
    detail.textContent = step.detail;
    content.append(title, detail);
    item.append(content);
    list.append(item);
  });
  list.hidden = steps.length === 0;
  $("#route-summary-cues").textContent = `${steps.length}`;
}

function decodeRouteShape(encoded) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const points = [];
  const readDelta = () => {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += readDelta();
    lng += readDelta();
    points.push([lat / 1e6, lng / 1e6]);
  }
  return points;
}

async function resolveAndRoute() {
  const requestId = state.routeRequestId;
  $("#place-choices").replaceChildren();
  $("#route-status").textContent = "Looking for these places in OpenStreetMap…";
  $("#route-badge").textContent = "Finding map locations";
  $("#route-badge").className = "state-pill";
  setRouteActions({ reason: "Searching for the requested places before routing." });
  try {
    if (!state.destinationCandidates.length) {
      state.destinationCandidates = await geocodeEndpoint(state.destinationQuery, requestId);
      if (state.destinationCandidates.length && state.destinationNeedsConfirmation) state.destinationContext = "";
    }
    if (requestId !== state.routeRequestId) return;
    if (state.destinationCandidates.length === 1 && !state.destinationNeedsConfirmation) state.routeDestination = state.destinationCandidates[0];
    if (!state.destinationCandidates.length) {
      const error = new Error("Place not found");
      error.kind = "place";
      throw error;
    }
    if (state.requestMode === "current" || ["my location", "current location", "current position"].includes(state.originQuery.toLocaleLowerCase())) {
      if (!navigator.geolocation) {
        const error = new Error("Location is unsupported");
        error.kind = "location-unavailable";
        throw error;
      }
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, error => {
        error.kind = error.code === 1 ? "location-denied" : "location-unavailable";
        reject(error);
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }));
      if (requestId !== state.routeRequestId) return;
      const locationPlace = { name: "Your current location", alias: "Device location", lat: position.coords.latitude, lng: position.coords.longitude, source: "GPS" };
      state.originCandidates = [locationPlace];
      state.routeOrigin = locationPlace;
    }
    if (!state.originCandidates.length && state.requestMode !== "current") {
      state.originCandidates = await geocodeEndpoint(state.originQuery, requestId);
      if (state.originCandidates.length && state.originNeedsConfirmation) state.originContext = "";
    }
    if (requestId !== state.routeRequestId) return;
    if (!state.originCandidates.length || !state.destinationCandidates.length) {
      const missing = !state.originCandidates.length ? state.originQuery : state.destinationQuery;
      $("#route-status").textContent = `I couldn’t find “${missing}” in the Amritsar map results. Edit the name or add a public landmark.`;
      $("#route-badge").textContent = "Place not found";
      const back = document.createElement("button");
      back.type = "button";
      back.className = "btn secondary";
      back.dataset.view = "home";
      back.textContent = "Edit the request";
      back.addEventListener("click", () => showView("home"));
      $("#place-choices").append(back);
      const contribute = document.createElement("button");
      contribute.type = "button";
      contribute.className = "btn secondary";
      contribute.textContent = "Teach kidhr this place";
      contribute.addEventListener("click", () => {
        $("#contrib-origin").value = state.originQuery;
        $("#contrib-destination").value = state.destinationQuery;
        showView("contribute");
      });
      $("#place-choices").append(contribute);
      return;
    }
    if (state.originCandidates.length === 1 && !state.originNeedsConfirmation) state.routeOrigin = state.originCandidates[0];
    if (state.destinationCandidates.length === 1 && !state.destinationNeedsConfirmation) state.routeDestination = state.destinationCandidates[0];
    renderPlaceChoices();
    Object.values(state.maps).forEach(syncRouteMap);
    const hasAmbiguity = state.originCandidates.length > 1 || state.destinationCandidates.length > 1 || state.originNeedsConfirmation || state.destinationNeedsConfirmation;
    if (hasAmbiguity) {
      $("#route-status").textContent = "Confirm the map match for each highlighted endpoint before routing.";
      $("#route-badge").textContent = "Choose map pins";
      return;
    }
    if (state.routeOrigin.lat === state.routeDestination.lat && state.routeOrigin.lng === state.routeDestination.lng) {
      $("#route-status").textContent = "The start and destination resolved to the same map pin. Edit one endpoint and try again.";
      $("#route-badge").textContent = "Choose different places";
      return;
    }
    state.routeAvailable = true;
    loadMappedRoute();
  } catch (error) {
    if (requestId !== state.routeRequestId) return;
    const destination = state.destinationCandidates[0];
    if (destination && !state.destinationNeedsConfirmation) state.routeDestination = destination;
    if (error.kind === "place") {
      $("#route-status").textContent = `I couldn’t find “${state.destinationQuery}” in the Amritsar map results. Edit the name or add a public landmark.`;
      $("#route-badge").textContent = "Place not found";
    } else if (error.kind === "location-denied") {
      $("#route-status").textContent = `${endpointLabel(state.routeDestination, "destination")} is preserved. Location permission was denied; enter a starting landmark to continue.`;
      $("#route-badge").textContent = "Location denied";
    } else if (error.kind === "location-unavailable") {
      $("#route-status").textContent = `${endpointLabel(state.routeDestination, "destination")} is preserved. Your location is unavailable or timed out; enter a starting landmark to continue.`;
      $("#route-badge").textContent = "Location unavailable";
    } else {
      $("#route-status").textContent = "The map search could not connect. Your request is preserved; check the network and retry.";
      $("#route-badge").textContent = "Network failure";
    }
    setRouteActions({ reason: "No route is available to start or share yet." });
    addRouteAction("Retry map search", resolveAndRoute);
    const back = document.createElement("button");
    back.type = "button";
    back.className = "btn secondary";
    back.dataset.view = "home";
    back.textContent = "Edit the request";
    back.addEventListener("click", () => showView("home"));
    $("#place-choices").append(back);
  }
}

async function loadMappedRoute() {
  const requestId = state.routeRequestId;
  const origin = state.routeOrigin;
  const destination = state.routeDestination;
  if (!state.routeAvailable || !origin || !destination) return;
  $("#route-distance").textContent = "—";
  $("#route-time").textContent = "—";
  $("#route-status").textContent = "Checking mapped walking streets…";
  setRouteActions({ reason: "Checking mapped walking streets before enabling route actions." });
  $("#preview-steps").hidden = true;
  $("#route-note").hidden = true;
  $("#route-title").textContent = `${endpointLabel(origin, "origin")} to ${endpointLabel(destination, "destination")}`;
  $("#route-description").textContent = "Pedestrian route and turn instructions from mapped OpenStreetMap streets.";
  $("#route-key-start").textContent = endpointLabel(origin, "origin");
  $("#route-key-end").textContent = endpointLabel(destination, "destination");
  if (state.originContext || state.destinationContext) {
    $("#route-description").textContent = `Mapped walking route to the landmark anchors. Request context: ${[state.originContext, state.destinationContext].filter(Boolean).join(" → ")}.`;
  }
  const curated = origin.name === "Amritsar Railway Station" && destination.name === "Harmandir Sahib";
  $("#route-badge").textContent = curated ? "◆ Curated route" : "OpenStreetMap walking route";
  $("#route-badge").className = curated ? "verified-badge" : "state-pill";
  const request = {
    locations: [{ lat: origin.lat, lon: origin.lng }, { lat: destination.lat, lon: destination.lng }],
    costing: "pedestrian",
    units: "kilometers",
    language: state.lang === "hi" ? "hi-IN" : state.lang === "pa" ? "pa-IN" : "en-US"
  };
  try {
    let response = await fetch(`https://valhalla1.openstreetmap.de/route?json=${encodeURIComponent(JSON.stringify(request))}`);
    let instructionLanguage = request.language;
    if (!response.ok && instructionLanguage !== "en-US") {
      request.language = "en-US";
      instructionLanguage = "en-US";
      response = await fetch(`https://valhalla1.openstreetmap.de/route?json=${encodeURIComponent(JSON.stringify(request))}`);
    }
    if (!response.ok) throw new Error("Routing unavailable");
    const data = await response.json();
    if (requestId !== state.routeRequestId) return;
    const leg = data.trip?.legs?.[0];
    const summary = data.trip?.summary;
    if (!leg || !summary || !leg.shape) throw new Error("No walkable path was returned");
    const coordinates = Array.isArray(leg.shape?.coordinates)
      ? leg.shape.coordinates.map(([lng, lat]) => [lat, lng])
      : typeof leg.shape === "string" ? decodeRouteShape(leg.shape) : [];
    if (coordinates.length < 2) throw new Error("No walkable path was returned");
    state.routeGeometry = coordinates;
    const maneuvers = leg.maneuvers || [];
    state.routeInstructionLanguage = instructionLanguage;
    const maneuverSteps = maneuvers.map(maneuver => ({
          title: maneuver.instruction || "Continue along the mapped route",
          detail: maneuver.length > 0 ? `For ${(maneuver.length * 1000 < 100 ? `${Math.round(maneuver.length * 1000)} m` : `${maneuver.length.toFixed(1)} km`)}.` : ""
        }));
    state.activeRouteSteps = maneuverSteps.length ? maneuverSteps : curated ? routeSteps : [];
    renderRouteSteps(state.activeRouteSteps);
    $("#route-distance").textContent = `${summary.length.toFixed(1)} km`;
    $("#route-time").textContent = `${Math.max(1, Math.round(summary.time / 60))} min`;
    $("#route-status").textContent = instructionLanguage === "en-US" && state.lang !== "en"
      ? "Mapped walking route loaded. Turn instructions are in English because local-language instructions were unavailable."
      : "Mapped pedestrian route loaded from OpenStreetMap data.";
    setRouteActions({ canStart: Boolean(state.activeRouteSteps.length), canShare: true });
    $("#route-note").hidden = !curated;
    if (!state.activeRouteSteps.length) {
      $("#route-status").textContent = "The mapped path is available, but turn-by-turn instructions were not returned. You can view and share the map route.";
      setRouteActions({ canShare: true });
    }
    Object.values(state.maps).forEach(drawRoute);
  } catch (error) {
    if (requestId !== state.routeRequestId) return;
    const networkFailure = error instanceof TypeError;
    if (curated) {
      state.activeRouteSteps = routeSteps;
      renderRouteSteps(state.activeRouteSteps);
      $("#route-status").textContent = networkFailure
        ? "The routing service could not connect. Stored text directions are available, but no route line is shown."
        : "Live routing is unavailable. Stored text directions are available, but no route line is shown.";
      $("#route-badge").textContent = "Curated text directions";
      $("#route-note").hidden = false;
      setRouteActions({ canStart: true, reason: "Stored curated text steps are available; sharing is disabled because no mapped route loaded." });
    } else {
      $("#route-status").textContent = networkFailure
        ? "The routing service could not connect. Check the network and retry; no walking path is shown."
        : "Live routing is unavailable. No walking path is shown. Retry the request or choose another destination.";
      $("#route-badge").textContent = networkFailure ? "Network failure" : "Routing unavailable";
      $("#route-badge").className = "state-pill";
      setRouteActions({ reason: "Routing failed, so there is no route to start or share." });
    }
    addRouteAction("Retry route", loadMappedRoute);
  }
}

function initMap(id) {
  if (state.maps[id]) {
    state.maps[id].invalidateSize();
    return;
  }
  const target = document.getElementById(id);
  if (!target) return;
  if (!window.L) {
    target.innerHTML = '<div style="padding:24px">Map tiles need a network connection. The route steps are still available.</div>';
    return;
  }
  const map = L.map(id, { zoomControl: true }).setView([31.627, 74.872], 15);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
  state.maps[id] = map;
  syncRouteMap(map);
}

function drawRoute(map) {
  syncRouteMap(map);
}

function syncRouteMap(map) {
  map.kidhrLayers?.forEach(layer => map.removeLayer(layer));
  map.kidhrLayers = [];
  const points = [state.routeOrigin, state.routeDestination].filter(Boolean);
  const candidatePins = [state.originCandidates.length > 1 || state.originNeedsConfirmation ? state.originCandidates : [], state.destinationCandidates.length > 1 || state.destinationNeedsConfirmation ? state.destinationCandidates : []].flat();
  points.forEach((place, index) => {
    const context = index === 0 ? state.originContext : state.destinationContext;
    const marker = L.marker([place.lat, place.lng]).addTo(map).bindPopup(`${index === 0 ? "Start" : "Destination"}: ${place.name}${context ? ` · ${context}` : ""}`);
    map.kidhrLayers.push(marker);
  });
  candidatePins.forEach(place => {
      const marker = L.marker([place.lat, place.lng]).addTo(map).bindPopup(`Map match: ${place.name}`);
      map.kidhrLayers.push(marker);
    });
  if (state.routeGeometry?.length) {
    const line = L.polyline(state.routeGeometry, { color: "#16352d", weight: 6, opacity: .9 }).addTo(map);
    map.kidhrLayers.push(line);
    map.fitBounds(line.getBounds(), { padding: [30, 30] });
  } else if (points.length || candidatePins.length) {
    const allPoints = [...points, ...candidatePins];
    map.fitBounds(L.latLngBounds(allPoints.map(place => [place.lat, place.lng])), { padding: [30, 30], maxZoom: 15 });
  }
}

let holdCueContext;

async function playHoldStartCue() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  holdCueContext ||= new AudioContext();
  if (holdCueContext.state === "suspended") await holdCueContext.resume();

  await new Promise(resolve => {
    const startedAt = holdCueContext.currentTime;
    const oscillator = holdCueContext.createOscillator();
    const gain = holdCueContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(720, startedAt);
    oscillator.frequency.exponentialRampToValueAtTime(960, startedAt + .06);
    gain.gain.setValueAtTime(.0001, startedAt);
    gain.gain.exponentialRampToValueAtTime(.08, startedAt + .01);
    gain.gain.exponentialRampToValueAtTime(.0001, startedAt + .06);
    oscillator.connect(gain);
    gain.connect(holdCueContext.destination);
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect();
      gain.disconnect();
      resolve();
    }, { once: true });
    oscillator.start(startedAt);
    oscillator.stop(startedAt + .065);
  });
}

function bindHoldToTalk(buttonId, targetId) {
  const button = document.getElementById(buttonId);
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const help = button.querySelector("small");
  const defaultHelp = help?.textContent;
  let recognition;
  let promptDelay;
  let isHeld = false;

  const setButtonState = stateName => {
    button.classList.toggle("starting", stateName === "starting");
    button.classList.toggle("listening", stateName === "listening");
    button.setAttribute("aria-pressed", String(stateName !== "idle"));
    if (help) help.textContent = stateName === "starting" ? "Starting…" : stateName === "listening" ? copy[state.lang].listen : defaultHelp;
  };

  const startRecognition = () => {
    if (!isHeld) return;
    recognition = new Recognition();
    recognition.lang = state.lang === "pa" ? "pa-IN" : state.lang === "hi" ? "hi-IN" : "en-IN";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = event => {
      const transcript = [...event.results].map(result => result[0].transcript).join(" ");
      const target = document.getElementById(targetId);
      if (target) target.value = transcript;
    };
    recognition.onerror = event => {
      setButtonState("idle");
      const message = event.error === "not-allowed" ? "Microphone permission was denied. Please type your request." : "I couldn't hear that clearly. Your typed details are still here.";
      toast(message);
      speak(message);
    };
    recognition.onend = () => {
      recognition = null;
      setButtonState("idle");
    };
    try {
      recognition.start();
      setButtonState("listening");
      toast(copy[state.lang].listen);
    } catch (_) {
      recognition = null;
      setButtonState("idle");
    }
  };

  const start = async event => {
    event.preventDefault();
    if (isHeld) return;
    if (!Recognition) {
      toast("Voice recognition is not available here. You can type instead.");
      document.getElementById(targetId)?.focus();
      return;
    }
    isHeld = true;
    setButtonState("starting");
    try {
      await playHoldStartCue();
    } catch (_) {}
    if (!isHeld) return;
    promptDelay = setTimeout(startRecognition, 25);
  };
  const stop = event => {
    event.preventDefault();
    isHeld = false;
    clearTimeout(promptDelay);
    promptDelay = null;
    if (recognition) recognition.stop();
    setButtonState("idle");
  };
  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", stop);
  button.addEventListener("pointercancel", stop);
  button.addEventListener("pointerleave", event => { if (event.buttons) stop(event); });
  button.addEventListener("contextmenu", event => event.preventDefault());
}

function bindTapToTalk(buttonId, targetId, statusId) {
  const button = document.getElementById(buttonId);
  const target = document.getElementById(targetId);
  const status = document.getElementById(statusId);
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const label = button.querySelector("strong");
  const help = button.querySelector("small");
  const defaultLabel = label.textContent;
  const defaultHelp = help.textContent;
  let recognition = null;
  let transcriptReceived = false;

  const renderState = (name, message) => {
    button.classList.toggle("listening", name === "listening");
    button.classList.toggle("starting", name === "processing");
    button.setAttribute("aria-pressed", String(name === "listening"));
    status.classList.toggle("error", ["denied", "unsupported", "error"].includes(name));
    status.dataset.state = name;
    status.textContent = message;
    label.textContent = name === "listening" ? "Stop recording" : defaultLabel;
    help.textContent = name === "listening" ? "Listening — tap when you finish" : defaultHelp;
  };

  if (!Recognition) {
    renderState("unsupported", "Voice recognition is unsupported in this browser. Type your request instead.");
    button.disabled = true;
    return;
  }

  button.addEventListener("click", async () => {
    if (recognition) {
      renderState("processing", "Processing your speech… Your typed request remains available.");
      recognition.stop();
      return;
    }
    transcriptReceived = false;
    renderState("processing", "Starting the microphone…");
    try { await playHoldStartCue(); } catch (_) {}
    const nextRecognition = new Recognition();
    recognition = nextRecognition;
    nextRecognition.lang = state.lang === "pa" ? "pa-IN" : state.lang === "hi" ? "hi-IN" : "en-IN";
    nextRecognition.interimResults = true;
    nextRecognition.continuous = false;
    nextRecognition.onstart = () => renderState("listening", "Listening now. Tap Stop recording when you finish.");
    nextRecognition.onresult = event => {
      const transcript = [...event.results].map(result => result[0].transcript).join(" ").trim();
      if (!transcript) return;
      transcriptReceived = true;
      target.value = transcript;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      renderState("processing", "Speech received. Preparing your editable transcript…");
    };
    nextRecognition.onerror = event => {
      recognition = null;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        const message = "Microphone permission was denied. Type your request instead, or allow microphone access in browser settings and retry.";
        renderState("denied", message);
        speak(message);
      } else {
        const message = "Voice recognition had an error. Your typed request is still available; you can retry or continue typing.";
        renderState("error", message);
        speak(message);
      }
      target.focus();
    };
    nextRecognition.onend = () => {
      if (recognition !== nextRecognition) return;
      recognition = null;
      if (transcriptReceived) {
        renderState("ready", "Transcript ready. Edit it if needed, then continue.");
        parseRequest(target.value);
      } else if (status.dataset.state !== "denied" && status.dataset.state !== "error") {
        const message = "No speech was recognised. Record again or type your request.";
        renderState("error", message);
        speak(message);
        target.focus();
      }
    };
    try {
      nextRecognition.start();
    } catch (_) {
      recognition = null;
      const message = "Voice recognition could not start. Type your request or try again.";
      renderState("error", message);
      speak(message);
      target.focus();
    }
  });
}

function updateLanguage(announce = true) {
  localStorage.setItem("kidhr-lang", state.lang);
  $("#language-select").value = state.lang;
  syncTranscriptEdit();
  refreshReadback();
  if (!announce) return;
  toast(`Reply language changed to ${$("#language-select").selectedOptions[0].textContent}.`);
  speak($("#readback").textContent);
}

function updateNavigation() {
  if (state.navigationStatus !== "active") return;
  const steps = state.navigationSteps;
  const step = steps[state.navStep];
  if (!step) {
    clearNavigationSession();
    renderNavigation();
    return;
  }
  $("#navigate-title").textContent = step.title;
  $("#nav-detail").textContent = step.detail;
  $("#step-count").textContent = `Step ${state.navStep + 1} of ${steps.length}`;
  $("#next-step span").textContent = state.navStep === steps.length - 1 ? "Mark route finished" : "Next";
  $("#nav-audio-status").textContent = "";
  speak(`${step.title}. ${step.detail}`, state.routeInstructionLanguage, () => {
    $("#nav-audio-status").textContent = "Audio is unavailable. Keep following the readable instruction above.";
  });
}

function readPausedNavigation() {
  try {
    const saved = JSON.parse(localStorage.getItem(PAUSED_NAVIGATION_KEY));
    if (!saved || !Array.isArray(saved.steps) || !saved.steps.length || !Number.isInteger(saved.step) || saved.step < 0 || saved.step >= saved.steps.length) {
      localStorage.removeItem(PAUSED_NAVIGATION_KEY);
      return null;
    }
    return saved;
  } catch (_) {
    localStorage.removeItem(PAUSED_NAVIGATION_KEY);
    return null;
  }
}

function announceNavigation(message, language = state.routeInstructionLanguage) {
  const liveRegion = $("#navigation-announcement");
  liveRegion.textContent = "";
  requestAnimationFrame(() => { liveRegion.textContent = message; });
  speak(message, language);
}

function clearNavigationSession({ clearPaused = true } = {}) {
  state.navigationStatus = "idle";
  state.navStep = 0;
  state.navigationSteps = [];
  if (clearPaused) localStorage.removeItem(PAUSED_NAVIGATION_KEY);
}

function renderNavigation() {
  const active = state.navigationStatus === "active" && state.navigationSteps[state.navStep];
  if (state.navigationStatus === "active" && !active) clearNavigationSession();
  $("#active-navigation").hidden = !active;
  $("#navigation-arrival").hidden = state.navigationStatus !== "arrived";
  $("#navigation-empty").hidden = active || state.navigationStatus === "arrived";
  $("#nav-map").hidden = !active;
  $("#resume-navigation").hidden = !readPausedNavigation();
  if (active) updateNavigation();
}

function completeNavigation() {
  const destination = endpointLabel(state.routeDestination, "destination");
  const language = state.routeInstructionLanguage;
  clearNavigationSession();
  state.navigationStatus = "arrived";
  $("#arrival-detail").textContent = `You marked the route to ${destination} finished. Location was not used to detect arrival.`;
  renderNavigation();
  const message = `You marked the route to ${destination} finished.`;
  toast(message);
  announceNavigation(message, language);
}

function getClaims() {
  const saved = JSON.parse(localStorage.getItem("kidhr-claims") || "[]");
  return saved.length ? saved : [{ id: "seed-hall-katra", author: "amritsar-neighbour", origin: "Hall Gate", destination: "Katra Ahluwalia", steps: "Enter through Hall Gate, continue along Hall Bazaar and follow the public lane towards Katra Ahluwalia." }];
}

function renderClaim() {
  const claim = getClaims()[0];
  $("#claim-title").textContent = `${claim.origin} to ${claim.destination}`;
  $("#claim-steps").textContent = claim.steps;
  $("#claim-author").textContent = claim.author === state.deviceUser ? "Shared by you" : "Shared by a neighbour";
  $("#claim-card").dataset.claimId = claim.id;
  $("#claim-card").dataset.author = claim.author;
  $("#claim-count").textContent = `${getClaims().length} route${getClaims().length === 1 ? "" : "s"} to check`;
}

function reviewClaim(vote) {
  const card = $("#claim-card");
  if (card.dataset.author === state.deviceUser) {
    const message = "You cannot verify your own route. Another local person needs to review it.";
    toast(message); speak(message); return;
  }
  const reviews = JSON.parse(localStorage.getItem("kidhr-reviews") || "{}");
  if (reviews[card.dataset.claimId]) {
    const message = "You already reviewed this route. Duplicate reviews are not counted.";
    toast(message); speak(message); return;
  }
  reviews[card.dataset.claimId] = { vote, walked: $("#walked-it").checked, note: $("#review-note").value, savedAt: new Date().toISOString() };
  localStorage.setItem("kidhr-reviews", JSON.stringify(reviews));
  toast(copy[state.lang].review);
  speak(copy[state.lang].review);
  $$("[data-vote]").forEach(button => button.disabled = true);
}

function bindEvents() {
  $$('[data-view]').forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  $$('[data-view-link]').forEach(link => link.addEventListener("click", event => { event.preventDefault(); showView(link.dataset.viewLink); }));
  $("#find-form").addEventListener("submit", event => {
    event.preventDefault();
    const input = $("#find-input");
    const value = input.value.trim();
    setFieldError(input, $("#find-error"), value ? "" : "Enter a place or route to continue.");
    if (!value) {
      input.focus();
      return;
    }
    parseRequest(value);
  });
  $("#find-input").addEventListener("input", event => {
    if (event.target.value.trim()) setFieldError(event.target, $("#find-error"));
  });
  $("#transcript").addEventListener("input", event => {
    if (event.target.value.trim()) setFieldError(event.target, $("#transcript-error"));
  });
  $("#prompt-grid").addEventListener("click", event => { const button = event.target.closest("button"); if (!button) return; $("#find-input").value = button.textContent.replaceAll("“", "").replaceAll("”", ""); parseRequest($("#find-input").value); });
  $("#nearby-list").addEventListener("click", event => { const button = event.target.closest("button"); if (!button) return; $("#find-input").value = `My location to ${button.dataset.place}`; parseRequest($("#find-input").value); });
  $$('[data-alt]').forEach(button => button.addEventListener("click", () => { $("#transcript").value = button.dataset.alt; parseRequest(button.dataset.alt); }));
  $$('[data-edit-detail]').forEach(button => button.addEventListener("click", () => {
    const side = button.dataset.editDetail;
    state.editingEndpoint = side;
    const labels = state.lang === "hi"
      ? { origin: "शुरुआती जगह बदलें", destination: "मंज़िल बदलें", save: "जगह अपडेट करें", cancel: "रद्द करें" }
      : state.lang === "pa"
        ? { origin: "ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਬਦਲੋ", destination: "ਮੰਜ਼ਿਲ ਬਦਲੋ", save: "ਥਾਂ ਅੱਪਡੇਟ ਕਰੋ", cancel: "ਰੱਦ ਕਰੋ" }
        : { origin: "Change starting point", destination: "Change destination", save: "Update place", cancel: "Cancel" };
    $("#endpoint-editor-label").textContent = labels[side];
    $("#save-endpoint-edit").textContent = labels.save;
    $("#cancel-endpoint-edit").textContent = labels.cancel;
    const range = side === "origin" ? state.originRange : state.destinationRange;
    $("#endpoint-editor-input").value = range ? state.requestText.slice(range[0], range[1]) : "";
    $("#endpoint-editor").hidden = false;
    $("#endpoint-editor-input").placeholder = state.lang === "hi" ? "जगह का नाम लिखें" : state.lang === "pa" ? "ਥਾਂ ਦਾ ਨਾਮ ਲਿਖੋ" : "Type a place or landmark";
    $("#endpoint-editor-input").focus();
    $("#endpoint-editor-input").select();
  }));
  $("#cancel-endpoint-edit").addEventListener("click", () => {
    $("#endpoint-editor").hidden = true;
    state.editingEndpoint = null;
  });
  $("#save-endpoint-edit").addEventListener("click", () => {
    const replacement = $("#endpoint-editor-input").value.trim();
    if (!replacement) {
      toast(state.lang === "hi" ? "जगह का नाम लिखें।" : state.lang === "pa" ? "ਥਾਂ ਦਾ ਨਾਮ ਲਿਖੋ।" : "Enter a place name first.");
      $("#endpoint-editor-input").focus();
      return;
    }
    const side = state.editingEndpoint;
    const range = side === "origin" ? state.originRange : state.destinationRange;
    let updatedRequest;
    if (range) {
      updatedRequest = `${state.requestText.slice(0, range[0])}${replacement}${state.requestText.slice(range[1])}`.trim();
    } else {
      updatedRequest = `${replacement} to ${state.destinationQuery}`.trim();
    }
    $("#endpoint-editor").hidden = true;
    state.editingEndpoint = null;
    $("#find-input").value = updatedRequest;
    parseRequest(updatedRequest);
    const recognised = state.requestMode === "mapped" || (state.requestMode === "current" && state.routeDestination);
    toast(recognised ? "Place recognised. Review and confirm the route." : state.requestMode === "lookup" ? "Searching map after you confirm." : "Place not recognised. Try another public landmark.");
  });
  $("#confirm-route").addEventListener("click", () => {
    const editedRequest = $("#transcript").value.trim();
    if (editedRequest !== state.requestText) {
      if (!editedRequest) {
        setFieldError($("#transcript"), $("#transcript-error"), "Enter a place or route before confirming.");
        $("#transcript").focus();
        return;
      }
      $("#find-input").value = editedRequest;
      parseRequest(editedRequest);
      toast("Request updated. Review the corrected places, then confirm again.");
      return;
    }
    if (state.requestMode === "unknown") {
      $("#contrib-destination").value = $("#transcript").value;
      showView("contribute");
      const message = "Your request is preserved. Add public landmarks when you know them.";
      toast(message); speak(message); return;
    }
    if (state.requestMode === "unavailable") {
      const message = "Add both a start and destination, then try again.";
      toast(message); speak(message); showView("home"); return;
    }
    showView("route");
    $("#place-choices").replaceChildren();
    $("#route-summary-cues").textContent = "—";
    $("#preview-steps").hidden = true;
    $("#route-note").hidden = true;
    if (state.requestMode === "lookup" || state.requestMode === "current") {
      setRouteActions({ reason: "Searching for map locations before route actions are available." });
      $("#route-distance").textContent = "—";
      $("#route-time").textContent = "—";
      $("#route-title").textContent = "Finding your walking route";
      $("#route-description").textContent = "Looking up the place names and routing between the selected map pins.";
      $("#route-key-start").textContent = endpointLabel(state.routeOrigin, "origin");
      $("#route-key-end").textContent = endpointLabel(state.routeDestination, "destination");
      resolveAndRoute();
      const message = "Searching the map for both places.";
      toast(message); speak(message); return;
    }
    if (state.routeAvailable) {
      loadMappedRoute();
      const message = copy[state.lang].found;
      toast(message); speak(message);
    } else {
      $("#route-title").textContent = `${state.routeOrigin?.name || "Starting point"} to ${state.routeDestination?.name || "Unmatched place"}`;
      $("#route-description").textContent = "Enter a starting point and destination to find a mapped pedestrian route.";
      $("#route-key-start").textContent = state.routeOrigin?.name || "Starting point not identified";
      $("#route-key-end").textContent = state.routeDestination?.name || "Destination not identified";
      $("#route-badge").textContent = "Route unavailable";
      $("#route-badge").className = "state-pill";
      $("#route-status").textContent = "Both endpoint locations are required. Return to Find and enter a start and destination.";
      $("#route-distance").textContent = "—";
      $("#route-time").textContent = "—";
      $("#preview-steps").hidden = true;
      $("#route-note").hidden = true;
      setRouteActions({ reason: "Both mapped endpoints are required before route actions are available." });
      Object.values(state.maps).forEach(syncRouteMap);
      const message = "This prototype has no checked walking route for that request. No route has been drawn.";
      toast(message); speak(message);
    }
  });
  $("#place-choices").addEventListener("click", event => {
    const button = event.target.closest("[data-endpoint][data-candidate]");
    if (!button) return;
    const candidates = button.dataset.endpoint === "origin" ? state.originCandidates : state.destinationCandidates;
    const chosen = candidates[Number(button.dataset.candidate)];
    if (!chosen) return;
    if (button.dataset.endpoint === "origin") {
      state.routeOrigin = chosen;
      state.originCandidates = [chosen];
      state.originNeedsConfirmation = false;
    } else {
      state.routeDestination = chosen;
      state.destinationCandidates = [chosen];
      state.destinationNeedsConfirmation = false;
    }
    $("#route-key-start").textContent = endpointLabel(state.routeOrigin, "origin");
    $("#route-key-end").textContent = endpointLabel(state.routeDestination, "destination");
    $("#route-title").textContent = `${endpointLabel(state.routeOrigin, "origin")} to ${endpointLabel(state.routeDestination, "destination")}`;
    renderPlaceChoices();
    Object.values(state.maps).forEach(syncRouteMap);
    if (state.routeOrigin && state.routeDestination && state.originCandidates.length === 1 && state.destinationCandidates.length === 1 && !state.originNeedsConfirmation && !state.destinationNeedsConfirmation) {
      if (state.routeOrigin.lat === state.routeDestination.lat && state.routeOrigin.lng === state.routeDestination.lng) {
        $("#route-status").textContent = "The start and destination are the same place. Choose a different endpoint.";
        return;
      }
      state.routeAvailable = true;
      loadMappedRoute();
    }
  });
  $("#start-navigation").addEventListener("click", () => {
    localStorage.removeItem(PAUSED_NAVIGATION_KEY);
    state.navStep = 0;
    state.navigationSteps = state.activeRouteSteps.map(step => ({ ...step }));
    state.navigationStatus = "active";
    showView("navigate");
  });
  $("#repeat-step").addEventListener("click", () => {
    const step = state.navigationSteps[state.navStep];
    if (!step) return;
    $("#nav-audio-status").textContent = "Repeating this instruction aloud…";
    speak(`${step.title}. ${step.detail}`, state.routeInstructionLanguage, () => {
      $("#nav-audio-status").textContent = "Audio is unavailable. Keep following the readable instruction above.";
    }, () => {
      $("#nav-audio-status").textContent = "Instruction repeated aloud.";
    });
  });
  $("#next-step").addEventListener("click", () => {
    if (state.navigationStatus !== "active") return;
    if (state.navStep < state.navigationSteps.length - 1) {
      state.navStep += 1;
      updateNavigation();
      return;
    }
    completeNavigation();
  });
  $("#wrong-way").addEventListener("click", () => { const message = "This step is flagged for review. A new route will appear only when a mapped alternative is available."; toast(message); speak(message); });
  $("#pause-nav").addEventListener("click", () => {
    if (state.navigationStatus !== "active") return;
    localStorage.setItem(PAUSED_NAVIGATION_KEY, JSON.stringify({
      steps: state.navigationSteps,
      step: state.navStep,
      language: state.routeInstructionLanguage,
      origin: state.routeOrigin,
      destination: state.routeDestination,
      geometry: state.routeGeometry
    }));
    clearNavigationSession({ clearPaused: false });
    renderNavigation();
    const message = "Navigation paused. You can resume it from Navigate.";
    toast(message);
    announceNavigation(message);
  });
  $("#stop-nav").addEventListener("click", () => {
    clearNavigationSession();
    renderNavigation();
    const message = "Navigation stopped. No route is active.";
    toast(message);
    announceNavigation(message);
  });
  $("#resume-navigation").addEventListener("click", () => {
    const paused = readPausedNavigation();
    if (!paused) {
      renderNavigation();
      return;
    }
    localStorage.removeItem(PAUSED_NAVIGATION_KEY);
    state.navigationSteps = paused.steps;
    state.navStep = paused.step;
    state.routeInstructionLanguage = paused.language || "en-US";
    state.routeOrigin = paused.origin || null;
    state.routeDestination = paused.destination || null;
    state.routeGeometry = Array.isArray(paused.geometry) ? paused.geometry : null;
    state.navigationStatus = "active";
    renderNavigation();
  });
  $("#arrival-done").addEventListener("click", () => {
    clearNavigationSession();
    renderNavigation();
  });
  $("#share-route").addEventListener("click", async () => {
    if (!state.routeGeometry || !state.routeOrigin || !state.routeDestination) return;
    const text = `kidhr route: ${state.routeOrigin.name} to ${state.routeDestination.name} · mapped walking route`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "kidhr route", text, url: location.href });
        toast("Route shared.");
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${location.href}`);
      toast("Route link copied.");
    } catch (_) {
      toast("Sharing is unavailable in this browser. The route is still open here.");
    }
  });
  $("#memory-search").addEventListener("input", event => { const query = event.target.value.toLowerCase(); renderMemory(memory.filter(item => `${item.was} ${item.now} ${item.note}`.toLowerCase().includes(query))); });
  $("#memory-grid").addEventListener("click", event => { const button = event.target.closest("[data-view]"); if (button) showView(button.dataset.view); });
  $("#language-select").addEventListener("change", event => { state.lang = event.target.value; updateLanguage(); });
  $$('[data-script]').forEach(button => button.addEventListener("click", () => { state.script = button.dataset.script; localStorage.setItem("kidhr-script", state.script); $$('[data-script]').forEach(item => item.classList.toggle("active", item === button)); syncTranscriptEdit(); refreshReadback(true); toast("Script changed. Place names remain the same."); }));
  $("#large-text-btn").addEventListener("click", () => { document.body.classList.toggle("large-text"); localStorage.setItem("kidhr-large-text", document.body.classList.contains("large-text")); });
  $("#contribute-form").addEventListener("submit", event => {
    event.preventDefault();
    const fields = [
      [$("#contrib-origin"), $("#contrib-origin-error"), "Enter the starting landmark."],
      [$("#contrib-destination"), $("#contrib-destination-error"), "Enter the destination."],
      [$("#contrib-steps"), $("#contrib-steps-error"), "Describe the landmarks and turns."],
      [$("#public-place"), $("#public-place-error"), "Confirm that these are public landmarks."]
    ];
    let firstInvalid = null;
    fields.forEach(([input, error, message]) => {
      const valid = input.type === "checkbox" ? input.checked : Boolean(input.value.trim());
      setFieldError(input, error, valid ? "" : message);
      if (!valid && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    const claim = { id: crypto.randomUUID(), author: state.deviceUser, origin: $("#contrib-origin").value.trim(), destination: $("#contrib-destination").value.trim(), steps: $("#contrib-steps").value.trim() };
    const claims = JSON.parse(localStorage.getItem("kidhr-claims") || "[]");
    claims.unshift(claim);
    localStorage.setItem("kidhr-claims", JSON.stringify(claims));
    renderClaim();
    event.target.reset();
    toast(copy[state.lang].saved);
    speak(copy[state.lang].saved);
    setTimeout(() => showView("verify"), 500);
  });
  $("#contribute-form").addEventListener("input", event => {
    const error = document.getElementById(`${event.target.id}-error`);
    if (error && (event.target.type === "checkbox" ? event.target.checked : event.target.value.trim())) setFieldError(event.target, error);
  });
  $("#contribute-form").addEventListener("reset", () => {
    ["contrib-origin", "contrib-destination", "contrib-steps", "public-place"].forEach(id => setFieldError(document.getElementById(id), document.getElementById(`${id}-error`)));
  });
  $$("[data-vote]").forEach(button => button.addEventListener("click", () => reviewClaim(button.dataset.vote)));
  $("#begin-btn").addEventListener("click", () => { $("#welcome").hidden = true; localStorage.setItem("kidhr-welcomed", "yes"); updateLanguage(false); });
  $$('[data-welcome-lang]').forEach(button => button.addEventListener("click", () => { $$('[data-welcome-lang]').forEach(item => item.classList.toggle("selected", item === button)); state.lang = button.dataset.welcomeLang; }));
  $("#install-btn").addEventListener("click", async () => { if (state.deferredInstall) { state.deferredInstall.prompt(); await state.deferredInstall.userChoice; state.deferredInstall = null; } else toast("Use your browser menu and choose “Install app” or “Add to Home Screen”."); });
  window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); state.deferredInstall = event; });
}

function init() {
  renderStaticData();
  bindEvents();
  bindTapToTalk("home-mic", "find-input", "home-voice-status");
  bindTapToTalk("voice-mic", "transcript", "transcript-voice-status");
  bindHoldToTalk("contribute-mic", "contrib-steps");
  $("#language-select").value = state.lang;
  $$('[data-script]').forEach(button => button.classList.toggle("active", button.dataset.script === state.script));
  parseRequest($("#transcript").value, { announce: false, navigate: false });
  if (localStorage.getItem("kidhr-large-text") === "true") document.body.classList.add("large-text");
  if (!localStorage.getItem("kidhr-welcomed")) $("#welcome").hidden = false;
  renderClaim();
  showView(location.hash.slice(1) || "home", false);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/service-worker.js");
}

document.addEventListener("DOMContentLoaded", init);
