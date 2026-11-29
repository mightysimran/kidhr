const places = window.KIDHR_AMRITSAR_PLACE_CATALOG?.places || [];
const normalizePlaceText = input => input.toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const homePlaceNames = ["Harmandir Sahib", "Jallianwala Bagh", "Amritsar Railway Station", "Attari-Wagah Border Check Post"];
const placeSearchEntries = places.flatMap(place => [place.name, ...place.alias.split("·").map(alias => alias.trim())]
  .map(alias => ({ place, key: normalizePlaceText(alias) }))
  .filter(({ key }) => key));

function findCatalogPlaceMentions(text) {
  const keys = [...new Set(placeSearchEntries.map(({ key }) => key))].sort((left, right) => right.length - left.length);
  const placePattern = keys
    .map(key => key.split(" ").map(token => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^\\p{L}\\p{M}\\p{N}]+"))
    .join("|");
  const matcher = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])(${placePattern})(?=$|[^\\p{L}\\p{M}\\p{N}])`, "giu");
  return [...text.matchAll(matcher)].map(match => {
    const key = normalizePlaceText(match[2]);
    return {
      start: match.index + match[1].length,
      end: match.index + match[1].length + match[2].length,
      key
    };
  });
}

function findCatalogRouteEndpoints(text) {
  const mentions = findCatalogPlaceMentions(text);
  if (!mentions.length) return null;
  const locationSignatures = mentions.map(({ key }) => [...new Set(placeSearchEntries
    .filter(entry => entry.key === key)
    .map(({ place }) => `${place.osmType || "curated"}/${place.osmId || place.name}`))].sort().join("|"));
  const hasOneDistinctLocation = new Set(locationSignatures).size === 1;
  return hasOneDistinctLocation
    ? { origin: null, destination: mentions.at(-1) }
    : { origin: mentions[0], destination: mentions.at(-1) };
}

function normalizeSpokenBrandName(message, language, protectedPlaceNames = []) {
  let spokenText = String(message);
  const protectedNames = [...new Set(protectedPlaceNames.filter(name => typeof name === "string" && /(?:\bkidhr\b|किद्धर|ਕਿੱਧਰ)/iu.test(name)))]
    .sort((left, right) => right.length - left.length);
  const placeholders = [];
  protectedNames.forEach((name, index) => {
    const placeholder = `\uE000${index}\uE001`;
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    spokenText = spokenText.replace(new RegExp(escapedName, "giu"), placeholder);
    placeholders.push([placeholder, name]);
  });
  const appWord = language === "hi" ? "ऐप" : language === "pa" ? "ਐਪ" : "app";
  spokenText = spokenText
    .replace(/\bkidhr\b/giu, appWord)
    .replace(/किद्धर/gu, appWord)
    .replace(/ਕਿੱਧਰ/gu, appWord);
  placeholders.forEach(([placeholder, name]) => { spokenText = spokenText.replaceAll(placeholder, name); });
  return spokenText;
}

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
  { type: "ALSO CALLED", was: "Amritsar Junction / Station", now: "Amritsar Railway Station", note: "These names resolve to the same mapped railway station record." },
  { type: "NEARBY REFERENCE", was: "Jallianwala wala bagh", now: "Jallianwala Bagh", note: "Colloquial phrasing connected to the current mapped memorial." }
];

const GEOCODER_SEARCH_ENDPOINT = "https://nominatim.openstreetmap.org/search";
const PAUSED_NAVIGATION_KEY = "kidhr-paused-navigation";
const travelModes = {
  pedestrian: {
    costing: "pedestrian",
    label: { en: "Walk", hi: { native: "पैदल", roman: "Paidal" }, pa: { native: "ਪੈਦਲ", roman: "Paidal" } },
    routeName: { en: "Walking", hi: { native: "पैदल", roman: "Paidal" }, pa: { native: "ਪੈਦਲ", roman: "Paidal" } },
    phrase: { en: "on foot", hi: { native: "पैदल", roman: "paidal" }, pa: { native: "ਪੈਦਲ", roman: "paidal" } }
  },
  bicycle: {
    costing: "bicycle",
    label: { en: "Bicycle", hi: { native: "साइकिल", roman: "Cycle" }, pa: { native: "ਸਾਈਕਲ", roman: "Cycle" } },
    routeName: { en: "Bicycle", hi: { native: "साइकिल", roman: "Cycle" }, pa: { native: "ਸਾਈਕਲ", roman: "Cycle" } },
    phrase: { en: "by bicycle", hi: { native: "साइकिल से", roman: "cycle se" }, pa: { native: "ਸਾਈਕਲ ਰਾਹੀਂ", roman: "cycle raahi" } }
  },
  motorcycle: {
    costing: "motorcycle",
    label: { en: "Motorcycle", hi: { native: "मोटरसाइकिल", roman: "Motorcycle" }, pa: { native: "ਮੋਟਰਸਾਈਕਲ", roman: "Motorcycle" } },
    routeName: { en: "Motorcycle", hi: { native: "मोटरसाइकिल", roman: "Motorcycle" }, pa: { native: "ਮੋਟਰਸਾਈਕਲ", roman: "Motorcycle" } },
    phrase: { en: "by motorcycle", hi: { native: "मोटरसाइकिल से", roman: "motorcycle se" }, pa: { native: "ਮੋਟਰਸਾਈਕਲ ਰਾਹੀਂ", roman: "motorcycle raahi" } }
  },
  motor_scooter: {
    costing: "motor_scooter",
    label: { en: "Scooter / moped", hi: { native: "स्कूटर / मोपेड", roman: "Scooter / moped" }, pa: { native: "ਸਕੂਟਰ / ਮੋਪੇਡ", roman: "Scooter / moped" } },
    routeName: { en: "Scooter", hi: { native: "स्कूटर", roman: "Scooter" }, pa: { native: "ਸਕੂਟਰ", roman: "Scooter" } },
    phrase: { en: "by scooter", hi: { native: "स्कूटर से", roman: "scooter se" }, pa: { native: "ਸਕੂਟਰ ਰਾਹੀਂ", roman: "scooter raahi" } }
  },
  auto: {
    costing: "auto",
    label: { en: "Car / auto-rickshaw", hi: { native: "कार / ऑटो-रिक्शा", roman: "Car / auto-rickshaw" }, pa: { native: "ਕਾਰ / ਆਟੋ-ਰਿਕਸ਼ਾ", roman: "Car / auto-rickshaw" } },
    routeName: { en: "Car / auto-rickshaw", hi: { native: "कार / ऑटो-रिक्शा", roman: "Car / auto-rickshaw" }, pa: { native: "ਕਾਰ / ਆਟੋ-ਰਿਕਸ਼ਾ", roman: "Car / auto-rickshaw" } },
    phrase: { en: "by car or auto-rickshaw", hi: { native: "कार या ऑटो से", roman: "car ya auto se" }, pa: { native: "ਕਾਰ ਜਾਂ ਆਟੋ ਰਾਹੀਂ", roman: "car jaan auto raahi" } }
  },
  bus: {
    costing: "bus",
    label: { en: "Bus (road route)", hi: { native: "बस (सड़क मार्ग)", roman: "Bus (road route)" }, pa: { native: "ਬੱਸ (ਸੜਕ ਰਸਤਾ)", roman: "Bus (road route)" } },
    routeName: { en: "Bus", hi: { native: "बस", roman: "Bus" }, pa: { native: "ਬੱਸ", roman: "Bus" } },
    phrase: { en: "by bus", hi: { native: "बस से", roman: "bus se" }, pa: { native: "ਬੱਸ ਰਾਹੀਂ", roman: "bus raahi" } }
  }
};
const travelModeUiCopy = {
  en: { label: "How are you travelling?", placeholder: "Choose a travel mode", help: "Bus mode gives road directions, not transit schedules." },
  hi: {
    native: { label: "आप किससे यात्रा करेंगे?", placeholder: "यात्रा का तरीका चुनें", help: "बस मोड सड़क का रास्ता देता है, समय-सारणी वाली सेवा नहीं।" },
    roman: { label: "Aap kis tarah safar karenge?", placeholder: "Safar ka tareeka chunein", help: "Bus mode sadak ka raasta deta hai, schedule wali service nahin." }
  },
  pa: {
    native: { label: "ਤੁਸੀਂ ਕਿਸ ਤਰ੍ਹਾਂ ਸਫ਼ਰ ਕਰੋਗੇ?", placeholder: "ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ", help: "ਬੱਸ ਮੋਡ ਸੜਕ ਦਾ ਰਸਤਾ ਦਿੰਦਾ ਹੈ, ਸਮਾਂ-ਸਾਰਣੀ ਨਹੀਂ।" },
    roman: { label: "Tusi kis tarah safar karoge?", placeholder: "Safar da dhang chuno", help: "Bus mode sadak da raah dinda hai, schedule wali service nahin." }
  }
};
const savedTravelMode = localStorage.getItem("kidhr-travel-mode");
const initialTravelMode = Object.hasOwn(travelModes, savedTravelMode) ? savedTravelMode : "";

function localizedTravelModeText(mode = state.travelMode, property = "label", language = state.textLang) {
  const value = travelModes[mode]?.[property];
  if (!value) return "";
  return language === "en" ? value.en : value[language]?.native || value.en;
}

const copy = {
  en: { confirm: "Railway Station to Darbar Sahib on foot. Is that right?", found: "I found the route. Shall we start?", saved: "Route submitted. It now appears in prototype review.", review: "Prototype review saved on this device.", listen: "Listening. Release when you finish." },
  hi: { confirm: "रेलवे स्टेशन से दरबार साहिब तक पैदल रास्ता ढूँढूँ?", found: "रास्ता मिल गया। शुरू करूँ?", saved: "रास्ता भेज दिया गया है। अब यह नमूना समीक्षा में दिखेगा।", review: "नमूना समीक्षा इसी डिवाइस पर सहेजी गई।", listen: "सुन रहा हूँ। बोलकर बटन छोड़ें।" },
  pa: { confirm: "ਰੇਲਵੇ ਸਟੇਸ਼ਨ ਤੋਂ ਦਰਬਾਰ ਸਾਹਿਬ ਤੱਕ ਪੈਦਲ ਰਸਤਾ ਲੱਭਾਂ?", found: "ਰਸਤਾ ਮਿਲ ਗਿਆ। ਸ਼ੁਰੂ ਕਰਾਂ?", saved: "ਰਸਤਾ ਭੇਜ ਦਿੱਤਾ ਹੈ। ਹੁਣ ਇਹ ਨਮੂਨਾ ਸਮੀਖਿਆ ਵਿੱਚ ਦਿਖੇਗਾ।", review: "ਨਮੂਨਾ ਸਮੀਖਿਆ ਇਸ ਡਿਵਾਈਸ ਉੱਤੇ ਸੰਭਾਲੀ ਗਈ।", listen: "ਸੁਣ ਰਿਹਾ ਹਾਂ। ਬੋਲ ਕੇ ਬਟਨ ਛੱਡੋ।" }
};
copy.en.confirm = "Choose places and how you want to travel.";
copy.hi.confirm = "जगहें और यात्रा का तरीका चुनें।";
copy.pa.confirm = "ਥਾਵਾਂ ਅਤੇ ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ।";

const flowCopy = {
  en: {
    findRequired: "Enter a place or route to continue.", transcriptRequired: "Enter a place or route before confirming.",
    placesMatched: "Places matched", placesMatchedDetail: "Both endpoints are mapped. I’ll request a pedestrian route between these pins.", confirm: "Yes, that’s right", ready: "Ready to confirm",
    searchMap: "Search map and route", searchingMap: "Searching the map for both places.", findingRoute: "Finding your walking route", findingDetail: "Looking up the place names and routing between the selected map pins.",
    checking: "Checking mapped walking streets…", mappedLoaded: "Mapped pedestrian route loaded from OpenStreetMap data.", englishFallback: "Mapped walking route loaded. Turn instructions are shown in their original English because a trustworthy translation was unavailable.",
    routeUnavailable: "Routing is unavailable. No walking path is shown. Retry the request or choose another destination.", networkRoute: "The routing service could not connect. Check the network and retry; no walking path is shown.", retryRoute: "Retry route",
    repeat: "Repeat", repeating: "Repeating this instruction aloud…", repeated: "Instruction repeated aloud.", audioUnavailable: "Audio is unavailable. Keep following the readable instruction above.", speechUnavailable: "Speech is unavailable in your selected language. Check your connection or install a matching voice on your device.", speechDismiss: "Dismiss",
    next: "Next", finish: "Mark route finished", wrong: "Wrong route", pause: "Pause", stop: "Stop", step: ({ current, total }) => `Step ${current} of ${total}`,
    wrongFeedback: "This step is flagged for review. A new route will appear only when a mapped alternative is available.", paused: "Navigation paused. You can resume it from Navigate.", stopped: "Navigation stopped. No route is active.",
    arrival: ({ destination }) => `You marked the route to ${destination} finished.`, arrivalDetail: ({ destination }) => `You marked the route to ${destination} finished. Location was not used to detect arrival.`,
    languageChanged: ({ language }) => `Reply language changed to ${language}.`, scriptChanged: ({ script }) => `${script} selected. Place names remain unchanged.`
  },
  hi: {
    native: {
      findRequired: "आगे बढ़ने के लिए कोई जगह या रास्ता लिखें।", transcriptRequired: "पुष्टि से पहले कोई जगह या रास्ता लिखें।", placesMatched: "जगहें मिल गईं", placesMatchedDetail: "दोनों जगहें नक्शे पर मिल गईं। अब इन पिनों के बीच पैदल रास्ता खोजा जाएगा।", confirm: "हाँ, यही है", ready: "पुष्टि के लिए तैयार",
      searchMap: "नक्शे पर रास्ता खोजें", searchingMap: "नक्शे पर दोनों जगहें खोजी जा रही हैं।", findingRoute: "आपका पैदल रास्ता खोजा जा रहा है", findingDetail: "जगहों के नाम खोजकर चुने हुए नक्शा पिनों के बीच रास्ता बनाया जा रहा है।", checking: "नक्शे की पैदल सड़कें जाँची जा रही हैं…", mappedLoaded: "OpenStreetMap डेटा से पैदल रास्ता मिल गया।", englishFallback: "पैदल रास्ता मिल गया। भरोसेमंद अनुवाद उपलब्ध न होने के कारण मोड़ के निर्देश मूल अंग्रेज़ी में दिखाए गए हैं।", routeUnavailable: "रास्ता उपलब्ध नहीं है। कोई पैदल रास्ता नहीं दिखाया गया। दोबारा कोशिश करें या दूसरी मंज़िल चुनें।", networkRoute: "रूटिंग सेवा से संपर्क नहीं हो सका। नेटवर्क जाँचकर फिर कोशिश करें; कोई रास्ता नहीं दिखाया गया।", retryRoute: "रास्ता फिर खोजें",
      repeat: "दोहराएँ", repeating: "यह निर्देश फिर से सुनाया जा रहा है…", repeated: "निर्देश फिर से सुना दिया गया।", audioUnavailable: "ऑडियो उपलब्ध नहीं है। ऊपर लिखा निर्देश पढ़कर आगे बढ़ें।", speechUnavailable: "चुनी हुई भाषा में आवाज़ उपलब्ध नहीं है। इंटरनेट जाँचें या अपने डिवाइस में इस भाषा की आवाज़ इंस्टॉल करें।", speechDismiss: "बंद करें", next: "अगला", finish: "रास्ता पूरा चिह्नित करें", wrong: "गलत रास्ता", pause: "रोकें", stop: "बंद करें", step: ({ current, total }) => `चरण ${current}, कुल ${total}`,
      wrongFeedback: "इस चरण को जाँच के लिए चिह्नित किया गया है। नक्शे पर दूसरा रास्ता मिलने पर ही नया रास्ता दिखेगा।", paused: "नेविगेशन रोका गया है। Navigate से इसे फिर शुरू कर सकते हैं।", stopped: "नेविगेशन बंद हो गया। कोई रास्ता सक्रिय नहीं है।", arrival: ({ destination }) => `${destination} का रास्ता पूरा चिह्नित किया गया।`, arrivalDetail: ({ destination }) => `${destination} का रास्ता आपने पूरा चिह्नित किया। पहुँच की पहचान के लिए लोकेशन का उपयोग नहीं हुआ।`, languageChanged: ({ language }) => `जवाब की भाषा ${language} कर दी गई है।`, scriptChanged: ({ script }) => `${script} चुनी गई। जगहों के नाम नहीं बदले हैं।`,
    },
    roman: {
      findRequired: "Aage badhne ke liye koi jagah ya raasta likhein.", transcriptRequired: "Pushti se pehle koi jagah ya raasta likhein.", placesMatched: "Jagah mil gayi", placesMatchedDetail: "Dono jagah map par mil gayi hain. Ab in pins ke beech paidal raasta dhoondha jayega.", confirm: "Haan, yahi hai", ready: "Pushti ke liye taiyaar", searchMap: "Map par raasta dhoondhein", searchingMap: "Map par dono jagah dhoondhi ja rahi hain.", findingRoute: "Aapka paidal raasta dhoondha ja raha hai", findingDetail: "Jagah ke naam dhoondhkar chune hue map pins ke beech raasta banaya ja raha hai.", checking: "Map ki paidal sadkein jaanchi ja rahi hain…", mappedLoaded: "OpenStreetMap data se paidal raasta mil gaya.", englishFallback: "Paidal raasta mil gaya. Bharosemand tarjuma na milne par mod ke nirdesh asli English mein dikh rahe hain.", routeUnavailable: "Raasta uplabdh nahin hai. Koi paidal raasta nahin dikhaya gaya. Dobara koshish karein ya doosri manzil chunein.", networkRoute: "Routing service se sampark nahin ho saka. Network jaanchkar phir koshish karein; koi raasta nahin dikhaya gaya.", retryRoute: "Raasta phir dhoondhein", repeat: "Dohrayein", repeating: "Yeh nirdesh phir sunaya ja raha hai…", repeated: "Nirdesh phir suna diya gaya.", audioUnavailable: "Audio uplabdh nahin hai. Upar likha nirdesh padhkar aage badhein.", next: "Agla", finish: "Raasta poora mark karein", wrong: "Galat raasta", pause: "Rokein", stop: "Band karein", step: ({ current, total }) => `Kadam ${current}, kul ${total}`, wrongFeedback: "Is kadam ko jaanch ke liye mark kiya gaya hai. Map par doosra raasta milne par hi naya raasta dikhega.", paused: "Navigation roka gaya hai. Navigate se ise phir shuru kar sakte hain.", stopped: "Navigation band ho gaya. Koi raasta active nahin hai.", arrival: ({ destination }) => `${destination} ka raasta poora mark kiya gaya.`, arrivalDetail: ({ destination }) => `${destination} ka raasta aapne poora mark kiya. Pahunch jaanne ke liye location ka istemal nahin hua.`, languageChanged: ({ language }) => `Jawaab ki bhasha ${language} kar di gayi hai.`, scriptChanged: ({ script }) => `${script} chuni gayi. Jagah ke naam nahin badle hain.`,
    }
  },
  pa: {
    native: {
      findRequired: "ਅੱਗੇ ਜਾਣ ਲਈ ਕੋਈ ਥਾਂ ਜਾਂ ਰਸਤਾ ਲਿਖੋ।", transcriptRequired: "ਪੁਸ਼ਟੀ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਕੋਈ ਥਾਂ ਜਾਂ ਰਸਤਾ ਲਿਖੋ।", placesMatched: "ਥਾਵਾਂ ਮਿਲ ਗਈਆਂ", placesMatchedDetail: "ਦੋਵੇਂ ਥਾਵਾਂ ਨਕਸ਼ੇ ਉੱਤੇ ਮਿਲ ਗਈਆਂ। ਹੁਣ ਇਨ੍ਹਾਂ ਪਿੰਨਾਂ ਵਿਚਕਾਰ ਪੈਦਲ ਰਸਤਾ ਲੱਭਿਆ ਜਾਵੇਗਾ।", confirm: "ਹਾਂ, ਇਹੀ ਹੈ", ready: "ਪੁਸ਼ਟੀ ਲਈ ਤਿਆਰ", searchMap: "ਨਕਸ਼ੇ ਉੱਤੇ ਰਸਤਾ ਲੱਭੋ", searchingMap: "ਨਕਸ਼ੇ ਉੱਤੇ ਦੋਵੇਂ ਥਾਵਾਂ ਲੱਭੀਆਂ ਜਾ ਰਹੀਆਂ ਹਨ।", findingRoute: "ਤੁਹਾਡਾ ਪੈਦਲ ਰਸਤਾ ਲੱਭਿਆ ਜਾ ਰਿਹਾ ਹੈ", findingDetail: "ਥਾਵਾਂ ਦੇ ਨਾਂ ਲੱਭ ਕੇ ਚੁਣੇ ਹੋਏ ਨਕਸ਼ਾ ਪਿੰਨਾਂ ਵਿਚਕਾਰ ਰਸਤਾ ਬਣਾਇਆ ਜਾ ਰਿਹਾ ਹੈ।", checking: "ਨਕਸ਼ੇ ਦੀਆਂ ਪੈਦਲ ਸੜਕਾਂ ਜਾਂਚੀਆਂ ਜਾ ਰਹੀਆਂ ਹਨ…", mappedLoaded: "OpenStreetMap ਡਾਟੇ ਤੋਂ ਪੈਦਲ ਰਸਤਾ ਮਿਲ ਗਿਆ।", englishFallback: "ਪੈਦਲ ਰਸਤਾ ਮਿਲ ਗਿਆ। ਭਰੋਸੇਯੋਗ ਅਨੁਵਾਦ ਨਾ ਮਿਲਣ ਕਰਕੇ ਮੋੜਾਂ ਦੇ ਨਿਰਦੇਸ਼ ਅਸਲ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਦਿਖਾਏ ਗਏ ਹਨ।", routeUnavailable: "ਰਸਤਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਕੋਈ ਪੈਦਲ ਰਸਤਾ ਨਹੀਂ ਦਿਖਾਇਆ ਗਿਆ। ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ ਜਾਂ ਹੋਰ ਮੰਜ਼ਿਲ ਚੁਣੋ।", networkRoute: "ਰੂਟਿੰਗ ਸੇਵਾ ਨਾਲ ਸੰਪਰਕ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਨੈੱਟਵਰਕ ਜਾਂਚ ਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ; ਕੋਈ ਰਸਤਾ ਨਹੀਂ ਦਿਖਾਇਆ ਗਿਆ।", retryRoute: "ਰਸਤਾ ਫਿਰ ਲੱਭੋ", repeat: "ਦੁਹਰਾਓ", repeating: "ਇਹ ਨਿਰਦੇਸ਼ ਫਿਰ ਸੁਣਾਇਆ ਜਾ ਰਿਹਾ ਹੈ…", repeated: "ਨਿਰਦੇਸ਼ ਫਿਰ ਸੁਣਾ ਦਿੱਤਾ ਗਿਆ।", audioUnavailable: "ਆਡੀਓ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਉੱਪਰ ਲਿਖਿਆ ਨਿਰਦੇਸ਼ ਪੜ੍ਹ ਕੇ ਅੱਗੇ ਵਧੋ।", speechUnavailable: "ਚੁਣੀ ਹੋਈ ਭਾਸ਼ਾ ਵਿੱਚ ਆਵਾਜ਼ ਉਪਲਬਧ ਨਹੀਂ। ਇੰਟਰਨੈੱਟ ਜਾਂਚੋ ਜਾਂ ਆਪਣੇ ਡਿਵਾਈਸ ਵਿੱਚ ਇਸ ਭਾਸ਼ਾ ਦੀ ਆਵਾਜ਼ ਇੰਸਟਾਲ ਕਰੋ।", speechDismiss: "ਬੰਦ ਕਰੋ", next: "ਅਗਲਾ", finish: "ਰਸਤਾ ਪੂਰਾ ਦਰਜ ਕਰੋ", wrong: "ਗਲਤ ਰਸਤਾ", pause: "ਰੋਕੋ", stop: "ਬੰਦ ਕਰੋ", step: ({ current, total }) => `ਕਦਮ ${current}, ਕੁੱਲ ${total}`, wrongFeedback: "ਇਸ ਕਦਮ ਨੂੰ ਜਾਂਚ ਲਈ ਦਰਜ ਕੀਤਾ ਗਿਆ ਹੈ। ਨਕਸ਼ੇ ਉੱਤੇ ਹੋਰ ਰਸਤਾ ਮਿਲਣ ਉੱਤੇ ਹੀ ਨਵਾਂ ਰਸਤਾ ਦਿਖੇਗਾ।", paused: "ਨੇਵੀਗੇਸ਼ਨ ਰੋਕਿਆ ਗਿਆ ਹੈ। Navigate ਤੋਂ ਇਸਨੂੰ ਫਿਰ ਸ਼ੁਰੂ ਕਰ ਸਕਦੇ ਹੋ।", stopped: "ਨੇਵੀਗੇਸ਼ਨ ਬੰਦ ਹੋ ਗਿਆ। ਕੋਈ ਰਸਤਾ ਚਾਲੂ ਨਹੀਂ ਹੈ।", arrival: ({ destination }) => `${destination} ਦਾ ਰਸਤਾ ਪੂਰਾ ਦਰਜ ਕੀਤਾ ਗਿਆ।`, arrivalDetail: ({ destination }) => `${destination} ਦਾ ਰਸਤਾ ਤੁਸੀਂ ਪੂਰਾ ਦਰਜ ਕੀਤਾ। ਪਹੁੰਚ ਪਛਾਣਨ ਲਈ ਲੋਕੇਸ਼ਨ ਨਹੀਂ ਵਰਤੀ ਗਈ।`, languageChanged: ({ language }) => `ਜਵਾਬ ਦੀ ਭਾਸ਼ਾ ${language} ਕਰ ਦਿੱਤੀ ਗਈ ਹੈ।`, scriptChanged: ({ script }) => `${script} ਚੁਣੀ ਗਈ। ਥਾਵਾਂ ਦੇ ਨਾਂ ਨਹੀਂ ਬਦਲੇ ਹਨ।`,
    },
    roman: {
      findRequired: "Agge jaan layi koi thaan jaan raah likho.", transcriptRequired: "Pushti ton pehlan koi thaan jaan raah likho.", placesMatched: "Thaavan mil gayian", placesMatchedDetail: "Dovein thaavan map utte mil gayian. Hun inhan pins vichkar paidal raah labhega.", confirm: "Haan, ehi hai", ready: "Pushti layi taiyaar", searchMap: "Map utte raah labho", searchingMap: "Map utte dovein thaavan labhian ja rahi han.", findingRoute: "Tuhada paidal raah labhia ja riha hai", findingDetail: "Thaavan de naa labh ke chune hoye map pins vichkar raah banaya ja riha hai.", checking: "Map dian paidal sadkan jaanchian ja rahian han…", mappedLoaded: "OpenStreetMap data ton paidal raah mil gaya.", englishFallback: "Paidal raah mil gaya. Bharoseyog tarjuma na milan karke moran de nirdesh asli English vich dikhaye gaye han.", routeUnavailable: "Raah uplabdh nahin hai. Koi paidal raah nahin dikhaya gaya. Dubara koshish karo jaan hor manzil chuno.", networkRoute: "Routing seva naal sampark nahin ho sakya. Network jaanch ke dubara koshish karo; koi raah nahin dikhaya gaya.", retryRoute: "Raah phir labho", repeat: "Duhrao", repeating: "Eh nirdesh phir sunaya ja riha hai…", repeated: "Nirdesh phir suna ditta gaya.", audioUnavailable: "Audio uplabdh nahin hai. Utte likhia nirdesh parh ke agge vadho.", next: "Agla", finish: "Raah poora darj karo", wrong: "Galat raah", pause: "Roko", stop: "Band karo", step: ({ current, total }) => `Kadam ${current}, kull ${total}`, wrongFeedback: "Is kadam nu jaanch layi darj kita gaya hai. Map utte hor raah milan te hi nava raah dikhega.", paused: "Navigation rokia gaya hai. Navigate ton isnu phir shuru kar sakde ho.", stopped: "Navigation band ho gaya. Koi raah chalu nahin hai.", arrival: ({ destination }) => `${destination} da raah poora darj kita gaya.`, arrivalDetail: ({ destination }) => `${destination} da raah tusi poora darj kita. Pahunch pachhanan layi location nahin varti gayi.`, languageChanged: ({ language }) => `Jawaab di bhasha ${language} kar ditti gayi hai.`, scriptChanged: ({ script }) => `${script} chuni gayi. Thaavan de naa nahin badle han.`,
    }
  }
};

Object.assign(flowCopy.en, {
  placeNotFound: ({ place }) => `I couldn’t find “${place}” in the Amritsar map results. Edit the name or add a public landmark.`,
  confirmPins: "Confirm the map match for each highlighted endpoint before routing.", samePlace: "The start and destination resolved to the same map pin. Edit one endpoint and try again.",
  locationDenied: ({ destination }) => `${destination} is preserved. Location permission was denied; enter a starting landmark to continue.`, locationUnavailable: ({ destination }) => `${destination} is preserved. Your location is unavailable or timed out; enter a starting landmark to continue.`, mapNetwork: "The map search could not connect. Your request is preserved; check the network and retry."
});
Object.assign(flowCopy.hi.native, {
  placeNotFound: ({ place }) => `अमृतसर के नक्शे में “${place}” नहीं मिला। नाम बदलें या सार्वजनिक जगह जोड़ें।`, confirmPins: "रास्ता खोजने से पहले हर चुनी हुई जगह के नक्शा पिन की पुष्टि करें।", samePlace: "शुरुआत और मंज़िल का नक्शा पिन एक ही है। एक जगह बदलकर फिर कोशिश करें।", locationDenied: ({ destination }) => `${destination} सुरक्षित है। लोकेशन की अनुमति नहीं मिली; आगे बढ़ने के लिए शुरुआती जगह लिखें।`, locationUnavailable: ({ destination }) => `${destination} सुरक्षित है। आपकी लोकेशन उपलब्ध नहीं है; आगे बढ़ने के लिए शुरुआती जगह लिखें।`, mapNetwork: "नक्शा खोज से संपर्क नहीं हो सका। आपका अनुरोध सुरक्षित है; नेटवर्क जाँचकर फिर कोशिश करें।"
});
Object.assign(flowCopy.hi.roman, {
  placeNotFound: ({ place }) => `Amritsar ke map mein “${place}” nahin mila. Naam badlein ya sarvajanik jagah jodein.`, confirmPins: "Raasta dhoondhne se pehle har chuni jagah ke map pin ki pushti karein.", samePlace: "Shuruaat aur manzil ka map pin ek hi hai. Ek jagah badalkar phir koshish karein.", locationDenied: ({ destination }) => `${destination} surakshit hai. Location ki anumati nahin mili; aage badhne ke liye shuruaati jagah likhein.`, locationUnavailable: ({ destination }) => `${destination} surakshit hai. Aapki location uplabdh nahin hai; aage badhne ke liye shuruaati jagah likhein.`, mapNetwork: "Map search se sampark nahin ho saka. Aapka anurodh surakshit hai; network jaanchkar phir koshish karein."
});
Object.assign(flowCopy.pa.native, {
  placeNotFound: ({ place }) => `ਅੰਮ੍ਰਿਤਸਰ ਦੇ ਨਕਸ਼ੇ ਵਿੱਚ “${place}” ਨਹੀਂ ਮਿਲਿਆ। ਨਾਂ ਬਦਲੋ ਜਾਂ ਜਨਤਕ ਥਾਂ ਜੋੜੋ।`, confirmPins: "ਰਸਤਾ ਲੱਭਣ ਤੋਂ ਪਹਿਲਾਂ ਹਰ ਚੁਣੀ ਥਾਂ ਦੇ ਨਕਸ਼ਾ ਪਿੰਨ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ।", samePlace: "ਸ਼ੁਰੂਆਤ ਅਤੇ ਮੰਜ਼ਿਲ ਦਾ ਨਕਸ਼ਾ ਪਿੰਨ ਇੱਕੋ ਹੈ। ਇੱਕ ਥਾਂ ਬਦਲ ਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।", locationDenied: ({ destination }) => `${destination} ਸੁਰੱਖਿਅਤ ਹੈ। ਲੋਕੇਸ਼ਨ ਦੀ ਇਜਾਜ਼ਤ ਨਹੀਂ ਮਿਲੀ; ਅੱਗੇ ਜਾਣ ਲਈ ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਲਿਖੋ।`, locationUnavailable: ({ destination }) => `${destination} ਸੁਰੱਖਿਅਤ ਹੈ। ਤੁਹਾਡੀ ਲੋਕੇਸ਼ਨ ਉਪਲਬਧ ਨਹੀਂ ਹੈ; ਅੱਗੇ ਜਾਣ ਲਈ ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਲਿਖੋ।`, mapNetwork: "ਨਕਸ਼ਾ ਖੋਜ ਨਾਲ ਸੰਪਰਕ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਤੁਹਾਡੀ ਬੇਨਤੀ ਸੁਰੱਖਿਅਤ ਹੈ; ਨੈੱਟਵਰਕ ਜਾਂਚ ਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।"
});
Object.assign(flowCopy.pa.roman, {
  placeNotFound: ({ place }) => `Amritsar de map vich “${place}” nahin milia. Naa badlo jaan janatak thaan jodo.`, confirmPins: "Raah labhan ton pehlan har chuni thaan de map pin di pushti karo.", samePlace: "Shuruaat ate manzil da map pin iko hai. Ik thaan badal ke dubara koshish karo.", locationDenied: ({ destination }) => `${destination} surakhiyat hai. Location di ijazat nahin mili; agge jaan layi shuruaati thaan likho.`, locationUnavailable: ({ destination }) => `${destination} surakhiyat hai. Tuhadi location uplabdh nahin hai; agge jaan layi shuruaati thaan likho.`, mapNetwork: "Map search naal sampark nahin ho sakya. Tuhadi benti surakhiyat hai; network jaanch ke dubara koshish karo."
});

Object.assign(flowCopy.en, {
  placeNotRecognized: "Place not understood yet",
  locationRecoveryPrompt: ({ place }) => `I couldn’t identify “${place}.” Say it again by voice or edit it by text. You can also teach Kidhr a route the way locals describe it.`,
  repeatLocationByVoice: "Repeat by voice",
  editLocationByText: "Edit by text",
  teachLocalRoute: "Teach Kidhr the route locals know",
  repeatRoutePrompt: "Use the microphone to say the route again.",
  punjabiSpeechUnavailable: "You can speak Punjabi and Kidhr can understand your route request. This device can’t read Punjabi replies aloud."
});
Object.assign(flowCopy.hi.native, {
  placeNotRecognized: "जगह समझ नहीं आई",
  locationRecoveryPrompt: ({ place }) => `“${place}” की जगह समझ नहीं आई। इसे आवाज़ से फिर बोलें या लिखकर बदलें। आप किद्धर को स्थानीय लोगों के बताए रास्ते के बारे में भी सिखा सकते हैं।`,
  repeatLocationByVoice: "आवाज़ से फिर बोलें",
  editLocationByText: "लिखकर बदलें",
  teachLocalRoute: "स्थानीय रास्ता किद्धर को सिखाएँ",
  repeatRoutePrompt: "रास्ता फिर से बोलने के लिए माइक्रोफ़ोन दबाएँ।",
  punjabiSpeechUnavailable: "आप पंजाबी में बोल सकते हैं और किद्धर आपका रास्ते का अनुरोध समझ सकता है। यह डिवाइस पंजाबी जवाब बोलकर नहीं सुना सकता।"
});
Object.assign(flowCopy.hi.roman, {
  placeNotRecognized: "Jagah samajh nahin aayi",
  locationRecoveryPrompt: ({ place }) => `“${place}” ki jagah samajh nahin aayi. Ise awaaz se phir bolein ya likhkar badlein. Aap Kidhr ko local logon ke bataye raaste ke baare mein bhi sikha sakte hain.`,
  repeatLocationByVoice: "Awaaz se phir bolein",
  editLocationByText: "Likhkar badlein",
  teachLocalRoute: "Local raasta Kidhr ko sikhaein",
  repeatRoutePrompt: "Raasta phir se bolne ke liye microphone dabayein."
});
Object.assign(flowCopy.pa.native, {
  placeNotRecognized: "ਥਾਂ ਸਮਝ ਨਹੀਂ ਆਈ",
  locationRecoveryPrompt: ({ place }) => `“${place}” ਵਾਲੀ ਥਾਂ ਸਮਝ ਨਹੀਂ ਆਈ। ਇਸਨੂੰ ਆਵਾਜ਼ ਨਾਲ ਫਿਰ ਬੋਲੋ ਜਾਂ ਲਿਖ ਕੇ ਬਦਲੋ। ਤੁਸੀਂ ਕਿੱਧਰ ਨੂੰ ਸਥਾਨਕ ਲੋਕਾਂ ਦੇ ਦੱਸੇ ਰਸਤੇ ਬਾਰੇ ਵੀ ਸਿਖਾ ਸਕਦੇ ਹੋ।`,
  repeatLocationByVoice: "ਆਵਾਜ਼ ਨਾਲ ਫਿਰ ਬੋਲੋ",
  editLocationByText: "ਲਿਖ ਕੇ ਬਦਲੋ",
  teachLocalRoute: "ਸਥਾਨਕ ਰਸਤਾ ਕਿੱਧਰ ਨੂੰ ਸਿਖਾਓ",
  repeatRoutePrompt: "ਰਸਤਾ ਫਿਰ ਬੋਲਣ ਲਈ ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਦਬਾਓ।",
  punjabiSpeechUnavailable: "ਤੁਸੀਂ ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲ ਸਕਦੇ ਹੋ ਅਤੇ ਕਿੱਧਰ ਤੁਹਾਡੀ ਰਸਤੇ ਦੀ ਬੇਨਤੀ ਸਮਝ ਸਕਦਾ ਹੈ। ਇਹ ਡਿਵਾਈਸ ਪੰਜਾਬੀ ਜਵਾਬ ਬੋਲ ਕੇ ਨਹੀਂ ਸੁਣਾ ਸਕਦਾ।"
});
Object.assign(flowCopy.pa.roman, {
  placeNotRecognized: "Thaan samajh nahin aayi",
  locationRecoveryPrompt: ({ place }) => `“${place}” vali thaan samajh nahin aayi. Isnu awaaz naal phir bolo jaan likh ke badlo. Tusi Kidhr nu sthaanik lokan de dasse raah baare vi sikha sakde ho.`,
  repeatLocationByVoice: "Awaaz naal phir bolo",
  editLocationByText: "Likh ke badlo",
  teachLocalRoute: "Sthaanik raah Kidhr nu sikhao",
  repeatRoutePrompt: "Raah phir bolan layi microphone dabao."
});

Object.assign(flowCopy.en, {
  currentLocationLabel: "Your current location",
  singleDestinationTitle: "One destination understood",
  singleDestinationDetail: ({ destination }) => `You named ${destination} as where you want to go. Kidhr will use your current location as the start. Choose how you travel and confirm; then Kidhr will ask to use your location.`,
  singleDestinationReadback: ({ destination }) => `You want to go to ${destination}. Kidhr will use your current location as the start. Choose how you travel and confirm; then Kidhr will ask to use your location.`,
  singleDestinationModeReadback: ({ destination, mode }) => `Find a route from your current location to ${destination} ${mode}. Is that right? Kidhr will ask to use your location after you confirm.`,
  pairReadback: ({ origin, destination }) => `You want to go from ${origin} to ${destination}. Check both places, choose how you travel, and confirm to find a route.`,
  singleDestinationConfirm: "Use my location",
  pairLookupTitle: "Starting place and destination understood",
  pairLookupDetail: "Kidhr will look up both places after you confirm. Check the request, choose how you travel, and confirm to continue.",
  requestingLocation: "Destination found. Allow location access to use your current location as the start…",
  searchingSingleDestination: ({ destination }) => `Finding ${destination}. After that, Kidhr will ask to use your current location as the start.`,
  searchingBothPlaces: "Looking for both places in OpenStreetMap…"
});
Object.assign(flowCopy.hi.native, {
  currentLocationLabel: "आपकी मौजूदा लोकेशन",
  singleDestinationTitle: "एक मंज़िल समझी गई",
  singleDestinationDetail: ({ destination }) => `आपने ${destination} को मंज़िल बताया है। किद्धर शुरुआत आपकी मौजूदा लोकेशन से करेगा। यात्रा का तरीका चुनकर पुष्टि करें; फिर किद्धर लोकेशन इस्तेमाल करने की अनुमति माँगेगा।`,
  singleDestinationReadback: ({ destination }) => `आप ${destination} जाना चाहते हैं। शुरुआत आपकी मौजूदा लोकेशन से होगी। यात्रा का तरीका चुनकर पुष्टि करें; फिर किद्धर लोकेशन इस्तेमाल करने की अनुमति माँगेगा।`,
  singleDestinationModeReadback: ({ destination, mode }) => `क्या आपकी मौजूदा लोकेशन से ${destination} तक ${mode} रास्ता खोजूँ? पुष्टि के बाद किद्धर लोकेशन इस्तेमाल करने की अनुमति माँगेगा।`,
  pairReadback: ({ origin, destination }) => `आप ${origin} से ${destination} जाना चाहते हैं। दोनों जगह जाँचें, यात्रा का तरीका चुनें और रास्ता खोजने के लिए पुष्टि करें।`,
  singleDestinationConfirm: "मेरी लोकेशन से रास्ता खोजें",
  pairLookupTitle: "शुरुआत और मंज़िल समझी गई",
  pairLookupDetail: "पुष्टि के बाद किद्धर दोनों जगहें खोजेगा। अनुरोध जाँचें, यात्रा का तरीका चुनें और आगे बढ़ने के लिए पुष्टि करें।",
  requestingLocation: "मंज़िल मिल गई। शुरुआत के लिए अपनी मौजूदा लोकेशन इस्तेमाल करने की अनुमति दें…",
  searchingSingleDestination: ({ destination }) => `${destination} खोजा जा रहा है। इसके बाद किद्धर शुरुआत के लिए आपकी मौजूदा लोकेशन इस्तेमाल करने की अनुमति माँगेगा।`,
  searchingBothPlaces: "OpenStreetMap में दोनों जगहें खोजी जा रही हैं…"
});
Object.assign(flowCopy.hi.roman, {
  currentLocationLabel: "Aapki current location",
  singleDestinationTitle: "Ek manzil samajh aayi",
  singleDestinationDetail: ({ destination }) => `Aapne ${destination} ko manzil bataya hai. Kidhr shuruaat aapki current location se karega. Safar ka tareeka chunein aur pushti karein; phir Kidhr location istemal karne ki anumati maangega.`,
  singleDestinationReadback: ({ destination }) => `Aap ${destination} jaana chahte hain. Shuruaat aapki current location se hogi. Safar ka tareeka chunein aur pushti karein; phir Kidhr location istemal karne ki anumati maangega.`,
  singleDestinationModeReadback: ({ destination, mode }) => `Kya aapki current location se ${destination} tak ${mode} raasta dhoondhun? Pushti ke baad Kidhr location istemal karne ki anumati maangega.`,
  pairReadback: ({ origin, destination }) => `Aap ${origin} se ${destination} jaana chahte hain. Dono jagah jaanchein, safar ka tareeka chunein aur raasta dhoondhne ke liye pushti karein.`,
  singleDestinationConfirm: "Meri location se raasta dhoondhein",
  pairLookupTitle: "Shuruaat aur manzil samajh aayi",
  pairLookupDetail: "Pushti ke baad Kidhr dono jagah dhoondhega. Request jaanchein, safar ka tareeka chunein aur aage badhne ke liye pushti karein.",
  requestingLocation: "Manzil mil gayi. Shuruaat ke liye apni current location istemal karne ki anumati dein…",
  searchingSingleDestination: ({ destination }) => `${destination} dhoondha ja raha hai. Iske baad Kidhr shuruaat ke liye aapki current location istemal karne ki anumati maangega.`,
  searchingBothPlaces: "OpenStreetMap mein dono jagah dhoondhi ja rahi hain…"
});
Object.assign(flowCopy.pa.native, {
  currentLocationLabel: "ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ",
  singleDestinationTitle: "ਇੱਕ ਮੰਜ਼ਿਲ ਸਮਝ ਆਈ",
  singleDestinationDetail: ({ destination }) => `ਤੁਸੀਂ ${destination} ਨੂੰ ਮੰਜ਼ਿਲ ਦੱਸਿਆ ਹੈ। ਕਿੱਧਰ ਸ਼ੁਰੂਆਤ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਤੋਂ ਕਰੇਗਾ। ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ ਅਤੇ ਪੁਸ਼ਟੀ ਕਰੋ; ਫਿਰ ਕਿੱਧਰ ਲੋਕੇਸ਼ਨ ਵਰਤਣ ਦੀ ਇਜਾਜ਼ਤ ਮੰਗੇਗਾ।`,
  singleDestinationReadback: ({ destination }) => `ਤੁਸੀਂ ${destination} ਜਾਣਾ ਚਾਹੁੰਦੇ ਹੋ। ਸ਼ੁਰੂਆਤ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਤੋਂ ਹੋਵੇਗੀ। ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ ਅਤੇ ਪੁਸ਼ਟੀ ਕਰੋ; ਫਿਰ ਕਿੱਧਰ ਲੋਕੇਸ਼ਨ ਵਰਤਣ ਦੀ ਇਜਾਜ਼ਤ ਮੰਗੇਗਾ।`,
  singleDestinationModeReadback: ({ destination, mode }) => `ਕੀ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਤੋਂ ${destination} ਤੱਕ ${mode} ਰਸਤਾ ਲੱਭਾਂ? ਪੁਸ਼ਟੀ ਤੋਂ ਬਾਅਦ ਕਿੱਧਰ ਲੋਕੇਸ਼ਨ ਵਰਤਣ ਦੀ ਇਜਾਜ਼ਤ ਮੰਗੇਗਾ।`,
  pairReadback: ({ origin, destination }) => `ਤੁਸੀਂ ${origin} ਤੋਂ ${destination} ਜਾਣਾ ਚਾਹੁੰਦੇ ਹੋ। ਦੋਵੇਂ ਥਾਵਾਂ ਜਾਂਚੋ, ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ ਅਤੇ ਰਸਤਾ ਲੱਭਣ ਲਈ ਪੁਸ਼ਟੀ ਕਰੋ।`,
  singleDestinationConfirm: "ਮੇਰੀ ਲੋਕੇਸ਼ਨ ਤੋਂ ਰਸਤਾ ਲੱਭੋ",
  pairLookupTitle: "ਸ਼ੁਰੂਆਤ ਅਤੇ ਮੰਜ਼ਿਲ ਸਮਝ ਆਈ",
  pairLookupDetail: "ਪੁਸ਼ਟੀ ਤੋਂ ਬਾਅਦ ਕਿੱਧਰ ਦੋਵੇਂ ਥਾਵਾਂ ਲੱਭੇਗਾ। ਬੇਨਤੀ ਜਾਂਚੋ, ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ ਅਤੇ ਅੱਗੇ ਵਧਣ ਲਈ ਪੁਸ਼ਟੀ ਕਰੋ।",
  requestingLocation: "ਮੰਜ਼ਿਲ ਮਿਲ ਗਈ। ਸ਼ੁਰੂਆਤ ਲਈ ਆਪਣੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਵਰਤਣ ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ…",
  searchingSingleDestination: ({ destination }) => `${destination} ਲੱਭਿਆ ਜਾ ਰਿਹਾ ਹੈ। ਇਸ ਤੋਂ ਬਾਅਦ ਕਿੱਧਰ ਸ਼ੁਰੂਆਤ ਲਈ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਵਰਤਣ ਦੀ ਇਜਾਜ਼ਤ ਮੰਗੇਗਾ।`,
  searchingBothPlaces: "OpenStreetMap ਵਿੱਚ ਦੋਵੇਂ ਥਾਵਾਂ ਲੱਭੀਆਂ ਜਾ ਰਹੀਆਂ ਹਨ…"
});
Object.assign(flowCopy.pa.roman, {
  currentLocationLabel: "Tuhadi current location",
  singleDestinationTitle: "Ik manzil samajh aayi",
  singleDestinationDetail: ({ destination }) => `Tusi ${destination} nu manzil dassia hai. Kidhr shuruaat tuhadi current location ton karega. Safar da dhang chuno ate pushti karo; phir Kidhr location vartan di ijazat mangega.`,
  singleDestinationReadback: ({ destination }) => `Tusi ${destination} jaana chaunde ho. Shuruaat tuhadi current location ton hovegi. Safar da dhang chuno ate pushti karo; phir Kidhr location vartan di ijazat mangega.`,
  singleDestinationModeReadback: ({ destination, mode }) => `Ki tuhadi current location ton ${destination} tak ${mode} raah labhan? Pushti ton baad Kidhr location vartan di ijazat mangega.`,
  pairReadback: ({ origin, destination }) => `Tusi ${origin} ton ${destination} jaana chaunde ho. Dovein thavan jaancho, safar da dhang chuno ate raah labhan layi pushti karo.`,
  singleDestinationConfirm: "Meri location ton raah labho",
  pairLookupTitle: "Shuruaat ate manzil samajh aayi",
  pairLookupDetail: "Pushti ton baad Kidhr dovein thavan labhega. Benti jaancho, safar da dhang chuno ate agge jaan layi pushti karo.",
  requestingLocation: "Manzil mil gayi. Shuruaat layi apni current location vartan di ijazat deo…",
  searchingSingleDestination: ({ destination }) => `${destination} labhia ja riha hai. Is ton baad Kidhr shuruaat layi tuhadi current location vartan di ijazat mangega.`,
  searchingBothPlaces: "OpenStreetMap vich dovein thavan labhian ja rahian han…"
});

Object.assign(flowCopy.en, {
  placesMatchedDetail: "Both endpoints are mapped. Choose a travel mode before routing between these pins.",
  findingRoute: "Finding your route", checking: "Checking mapped roads and paths…", mappedLoaded: "Mapped route loaded from OpenStreetMap data.",
  englishFallback: "Mapped route loaded. Turn instructions are shown in English because a trustworthy translation was unavailable.",
  routeUnavailable: "Routing is unavailable for this mode. No route is shown. Retry or choose another travel mode.",
  networkRoute: "The routing service could not connect. Check the network and retry; no route is shown.",
  travelModeRequired: "Choose how you’re travelling before confirming the route."
});
Object.assign(flowCopy.hi.native, {
  placesMatchedDetail: "दोनों जगहें नक्शे पर मिल गईं। रास्ता खोजने से पहले यात्रा का तरीका चुनें।",
  findingRoute: "आपका रास्ता खोजा जा रहा है", checking: "नक्शे की सड़कों और रास्तों की जाँच हो रही है…", mappedLoaded: "OpenStreetMap डेटा से रास्ता मिल गया।",
  englishFallback: "रास्ता मिल गया। भरोसेमंद अनुवाद उपलब्ध न होने के कारण मोड़ के निर्देश अंग्रेज़ी में दिखाए गए हैं।",
  routeUnavailable: "इस तरीके के लिए रास्ता उपलब्ध नहीं है। कोई रास्ता नहीं दिखाया गया। फिर कोशिश करें या दूसरा तरीका चुनें।",
  networkRoute: "रूटिंग सेवा से संपर्क नहीं हो सका। नेटवर्क जाँचकर फिर कोशिश करें; कोई रास्ता नहीं दिखाया गया।",
  travelModeRequired: "रास्ते की पुष्टि से पहले यात्रा का तरीका चुनें।"
});
Object.assign(flowCopy.hi.roman, {
  placesMatchedDetail: "Dono jagah map par mil gayi hain. Raasta dhoondhne se pehle safar ka tareeka chunein.",
  findingRoute: "Aapka raasta dhoondha ja raha hai", checking: "Map ki sadkein aur raaste jaanche ja rahe hain…", mappedLoaded: "OpenStreetMap data se raasta mil gaya.",
  englishFallback: "Raasta mil gaya. Bharosemand tarjuma na milne par mod ke nirdesh English mein dikhaye gaye hain.",
  routeUnavailable: "Is tareeke ke liye raasta uplabdh nahin hai. Koi raasta nahin dikhaya gaya. Phir koshish karein ya doosra tareeka chunein.",
  networkRoute: "Routing service se sampark nahin ho saka. Network jaanchkar phir koshish karein; koi raasta nahin dikhaya gaya.",
  travelModeRequired: "Raaste ki pushti se pehle safar ka tareeka chunein."
});
Object.assign(flowCopy.pa.native, {
  placesMatchedDetail: "ਦੋਵੇਂ ਥਾਵਾਂ ਨਕਸ਼ੇ ਉੱਤੇ ਮਿਲ ਗਈਆਂ। ਰਸਤਾ ਲੱਭਣ ਤੋਂ ਪਹਿਲਾਂ ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ।",
  findingRoute: "ਤੁਹਾਡਾ ਰਸਤਾ ਲੱਭਿਆ ਜਾ ਰਿਹਾ ਹੈ", checking: "ਨਕਸ਼ੇ ਦੀਆਂ ਸੜਕਾਂ ਅਤੇ ਰਸਤਿਆਂ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ…", mappedLoaded: "OpenStreetMap ਡਾਟੇ ਤੋਂ ਰਸਤਾ ਮਿਲ ਗਿਆ।",
  englishFallback: "ਰਸਤਾ ਮਿਲ ਗਿਆ। ਭਰੋਸੇਯੋਗ ਅਨੁਵਾਦ ਨਾ ਮਿਲਣ ਕਰਕੇ ਮੋੜਾਂ ਦੇ ਨਿਰਦੇਸ਼ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਦਿਖਾਏ ਗਏ ਹਨ।",
  routeUnavailable: "ਇਸ ਢੰਗ ਲਈ ਰਸਤਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਕੋਈ ਰਸਤਾ ਨਹੀਂ ਦਿਖਾਇਆ ਗਿਆ। ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ ਜਾਂ ਹੋਰ ਢੰਗ ਚੁਣੋ।",
  networkRoute: "ਰੂਟਿੰਗ ਸੇਵਾ ਨਾਲ ਸੰਪਰਕ ਨਹੀਂ ਹੋ ਸਕਿਆ। ਨੈੱਟਵਰਕ ਜਾਂਚ ਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ; ਕੋਈ ਰਸਤਾ ਨਹੀਂ ਦਿਖਾਇਆ ਗਿਆ।",
  travelModeRequired: "ਰਸਤੇ ਦੀ ਪੁਸ਼ਟੀ ਤੋਂ ਪਹਿਲਾਂ ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ।"
});
Object.assign(flowCopy.pa.roman, {
  placesMatchedDetail: "Dovein thavan map utte mil gayian. Raah labhan ton pehlan safar da dhang chuno.",
  findingRoute: "Tuhada raah labhia ja riha hai", checking: "Map dian sadkan ate raah jaanche ja rahe han…", mappedLoaded: "OpenStreetMap data ton raah mil gaya.",
  englishFallback: "Raah mil gaya. Bharoseyog tarjuma na milan karke moran de nirdesh English vich dikhaye gaye han.",
  routeUnavailable: "Is dhang layi raah uplabdh nahin hai. Koi raah nahin dikhaya gaya. Dubara koshish karo jaan hor dhang chuno.",
  networkRoute: "Routing seva naal sampark nahin ho sakya. Network jaanch ke dubara koshish karo; koi raah nahin dikhaya gaya.",
  travelModeRequired: "Raah di pushti ton pehlan safar da dhang chuno."
});

const onboardingCopy = {
  en: {
    welcomeEyebrow: "WELCOME TO KIDHR", welcomeTitle: "Tell us where. We’ll find the way.", languageDescription: "Choose separate languages for spoken responses and app text.", continue: "Continue",
    choiceTitle: "How would you like to learn kidhr?", choiceDescription: "Follow a guided voice example, read quick instructions, or plan a route now.", takeTour: "Walk me through an example", readInstructions: "Read quick instructions", planRoute: "Plan a route instead", changeLanguage: "Change language",
    guideEyebrow: "QUICK GUIDE", guideTitle: "How kidhr finds your route", guideDescription: "Learn the steps from a familiar place name to directions you can review.",
    searchTitle: "Start with your voice", searchCopy: "Say only a destination, like ‘Darbar Sahib,’ to start from your current location. Or name both ends, like ‘Railway Station to Darbar Sahib.’ Review what kidhr understood before continuing.",
    modeTitle: "Choose how you travel", modeCopy: "Select walking, bicycle, motorcycle, scooter, car or auto-rickshaw, or bus road directions.",
    routeTitle: "Review, then start", routeCopy: "Confirm your request to load mapped directions. Start the route when it is ready.",
    exampleLabel: "VOICE EXAMPLE", exampleCopy: "Say one destination to start from your current location, or say both the starting place and destination.", exampleVoiceHint: "Say ‘Darbar Sahib’ to use your current location as the start, or ‘Railway Station to Darbar Sahib’ to name both places.", exampleTypedHint: "Voice input is unavailable. Type just a destination or enter both places below.", idleVoiceStatus: "Voice is idle. Tap the microphone to speak, or type your request below.", transcriptExampleHint: "One place? Say ‘Darbar Sahib.’ To name both ends, say ‘Railway Station to Darbar Sahib.’", contributeExampleHint: "Try describing a step, for example: ‘Turn left at the crossing.’", closeGuide: "Close guide", tryExample: "Try the voice example", planFromGuide: "Plan a route", openGuide: "How to use kidhr",
    walkthroughAriaLabel: "Guided walkthrough", walkthroughProgressLabel: "Walkthrough progress", walkthroughStepLabel: step => `STEP ${step} OF 3`, walkthroughExit: "Exit walkthrough", walkthroughFinish: "Finish walkthrough",
    walkthroughHomeTitle: "Start with your voice", walkthroughHomeCopy: "Say just where you’re going, like ‘Darbar Sahib,’ to use your current location as the start. Or say both: ‘Railway Station to Darbar Sahib.’", walkthroughTypedCopy: "Type one destination or both places in the request box. A single destination uses your current location after you confirm.", walkthroughVoiceTitle: "Review and choose how to travel", walkthroughVoiceCopy: "Check the transcript and matched places, choose a travel mode, then confirm.", walkthroughVoiceSingleCopy: "You named one place, so kidhr treats it as your destination. Choose a travel mode and confirm; then kidhr will request your current location as the start.", walkthroughVoicePairCopy: "Kidhr read a starting place and destination from your request. Check both, choose a travel mode, and confirm.", walkthroughRouteTitle: "Review your route", walkthroughRouteCopy: "Review the map and directions. Finish the walkthrough when you’re ready."
  },
  hi: {
    native: {
      welcomeEyebrow: "किद्धर में आपका स्वागत है", welcomeTitle: "आप जगह बताइए। रास्ता हम ढूँढेंगे।", languageDescription: "बोले जाने वाले जवाबों और ऐप के पाठ के लिए अलग-अलग भाषाएँ चुनें।", continue: "आगे बढ़ें",
      choiceTitle: "आप किद्धर को कैसे समझना चाहेंगे?", choiceDescription: "आवाज़ वाले उदाहरण के साथ सीखें, छोटे निर्देश पढ़ें, या सीधे रास्ता खोजें।", takeTour: "उदाहरण के साथ सीखें", readInstructions: "छोटे निर्देश पढ़ें", planRoute: "सीधे रास्ता खोजें", changeLanguage: "भाषा बदलें",
      guideEyebrow: "छोटे निर्देश", guideTitle: "किद्धर आपका रास्ता कैसे खोजता है", guideDescription: "जानी-पहचानी जगह का नाम देने से लेकर निर्देश देखने तक के चरण जानें।",
      searchTitle: "बोलकर शुरुआत करें", searchCopy: "सिर्फ़ मंज़िल का नाम बोलें, जैसे ‘दरबार साहिब’, तो किद्धर शुरुआत के लिए आपकी मौजूदा लोकेशन लेगा। या दोनों जगह बोलें: ‘Railway Station to Darbar Sahib।’ आगे बढ़ने से पहले समझे गए शब्द जाँचें।",
      modeTitle: "यात्रा का तरीका चुनें", modeCopy: "पैदल, साइकिल, मोटरसाइकिल, स्कूटर, कार या ऑटो-रिक्शा, या बस का सड़क मार्ग चुनें।",
      routeTitle: "रास्ता देखें, फिर शुरू करें", routeCopy: "नक्शे के निर्देश लाने के लिए अनुरोध की पुष्टि करें। रास्ता तैयार हो तो चलना शुरू करें।",
      exampleLabel: "आवाज़ वाला उदाहरण", exampleCopy: "सिर्फ़ मंज़िल बताएँ तो शुरुआत आपकी मौजूदा लोकेशन से होगी; या शुरुआत और मंज़िल दोनों बताएँ।", exampleVoiceHint: "‘दरबार साहिब’ बोलें तो शुरुआत आपकी लोकेशन से होगी। दोनों जगहों के लिए बोलें: ‘Railway Station to Darbar Sahib।’", exampleTypedHint: "आवाज़ उपलब्ध नहीं है। नीचे सिर्फ़ मंज़िल या शुरुआत और मंज़िल दोनों लिखें।", idleVoiceStatus: "आवाज़ तैयार है। बोलने के लिए माइक दबाएँ या नीचे अनुरोध लिखें।", transcriptExampleHint: "एक जगह? ‘दरबार साहिब’ बोलें। दोनों जगहों के लिए: ‘Railway Station to Darbar Sahib।’", contributeExampleHint: "एक मोड़ बताकर देखें: ‘चौराहे पर बाएँ मुड़ें।’", closeGuide: "जानकारी बंद करें", tryExample: "आवाज़ वाला उदाहरण आज़माएँ", planFromGuide: "सीधे रास्ता खोजें", openGuide: "किद्धर का उपयोग कैसे करें",
      walkthroughAriaLabel: "निर्देशित वॉकथ्रू", walkthroughProgressLabel: "जानकारी की प्रगति", walkthroughStepLabel: step => `चरण ${step} / 3`, walkthroughExit: "जानकारी से बाहर जाएँ", walkthroughFinish: "जानकारी पूरी करें",
      walkthroughHomeTitle: "बोलकर शुरुआत करें", walkthroughHomeCopy: "सिर्फ़ मंज़िल बोलें, जैसे ‘दरबार साहिब’, तो शुरुआत आपकी मौजूदा लोकेशन से होगी। या दोनों जगह बोलें: ‘Railway Station to Darbar Sahib।’", walkthroughTypedCopy: "अनुरोध बॉक्स में सिर्फ़ मंज़िल या दोनों जगह लिखें। पुष्टि के बाद एक मंज़िल के लिए मौजूदा लोकेशन इस्तेमाल होगी।", walkthroughVoiceTitle: "जाँचें और यात्रा का तरीका चुनें", walkthroughVoiceCopy: "लिखे हुए शब्द और मिली जगहें जाँचें, यात्रा का तरीका चुनें, फिर पुष्टि करें।", walkthroughVoiceSingleCopy: "आपने एक जगह बताई है, इसलिए किद्धर उसे मंज़िल मानेगा। यात्रा का तरीका चुनकर पुष्टि करें; फिर किद्धर शुरुआत के लिए आपकी लोकेशन माँगेगा।", walkthroughVoicePairCopy: "किद्धर ने शुरुआत और मंज़िल दोनों समझी हैं। दोनों जाँचें, यात्रा का तरीका चुनें और पुष्टि करें।", walkthroughRouteTitle: "अपना रास्ता देखें", walkthroughRouteCopy: "नक्शा और निर्देश देखें। तैयार होने पर जानकारी पूरी करें।"
    },
    roman: {
      welcomeEyebrow: "Kidhr mein aapka swagat hai", welcomeTitle: "Aap jagah batayein. Raasta hum dhoondhenge.", languageDescription: "Bole jaane wale jawaab aur app text ke liye alag bhashayein chunein.", continue: "Aage badhein",
      choiceTitle: "Aap Kidhr ko kaise samajhna chahenge?", choiceDescription: "Awaaz wali misaal ke saath seekhein, chhote nirdesh padhein, ya seedha raasta dhoondhein.", takeTour: "Misaal ke saath seekhein", readInstructions: "Chhote nirdesh padhein", planRoute: "Seedha raasta dhoondhein", changeLanguage: "Bhasha badlein",
      guideEyebrow: "Chhote nirdesh", guideTitle: "Kidhr aapka raasta kaise dhoondhta hai", guideDescription: "Jaani-pehchaani jagah ka naam dene se lekar nirdesh dekhne tak ke kadam jaaniye.",
      searchTitle: "Awaaz se shuru karein", searchCopy: "Sirf manzil bolein, jaise ‘Darbar Sahib’, to shuruaat aapki current location se hogi. Ya dono jagah bolein: ‘Railway Station to Darbar Sahib.’ Aage badhne se pehle samjhe gaye shabd dekhein.",
      modeTitle: "Safar ka tareeka chunein", modeCopy: "Paidal, cycle, motorcycle, scooter, car ya auto-rickshaw, ya bus ka sadak raasta chunein.",
      routeTitle: "Raasta dekhein, phir shuru karein", routeCopy: "Map ke nirdesh paane ke liye request ki pushti karein. Raasta taiyaar ho to chalna shuru karein.",
      exampleLabel: "Awaaz vali misaal", exampleCopy: "Sirf manzil dassoge tan shuruaat tuhadi current location ton hovegi; jaan dovein thavan dasso.", exampleVoiceHint: "‘Darbar Sahib’ bolo tan shuruaat current location ton hovegi. Dovein thavan layi bolo: ‘Railway Station to Darbar Sahib.’", exampleTypedHint: "Voice uplabdh nahin. Hethaan sirf manzil jaan dovein thavan likho.", idleVoiceStatus: "Awaaz taiyaar hai. Bolne layi mic dabao, jaan hethaan request likho.", transcriptExampleHint: "Ik thaan? ‘Darbar Sahib’ bolo. Dovein layi: ‘Railway Station to Darbar Sahib.’", contributeExampleHint: "Kadam dass ke dekho: ‘Chauraha te khabbe muro.’", closeGuide: "Jankari band karein", tryExample: "Awaaz vali misaal azmao", planFromGuide: "Seedha raasta dhoondhein", openGuide: "Kidhr kaise istemal karein",
      walkthroughAriaLabel: "Guided walkthrough", walkthroughProgressLabel: "Walkthrough progress", walkthroughStepLabel: step => `KADAM ${step} / 3`, walkthroughExit: "Walkthrough se bahar niklein", walkthroughFinish: "Walkthrough poora karein",
      walkthroughHomeTitle: "Awaaz se shuru karein", walkthroughHomeCopy: "Sirf manzil bolo, jaise ‘Darbar Sahib’, to shuruaat current location ton hovegi. Ya dovein thavan bolo: ‘Railway Station to Darbar Sahib.’", walkthroughTypedCopy: "Request box vich sirf manzil jaan dovein thavan likho. Pushti ton baad ik manzil layi current location varti jaavegi.", walkthroughVoiceTitle: "Jaancho ate safar da dhang chuno", walkthroughVoiceCopy: "Likhe shabd ate mili jagah dekho, safar da dhang chuno, phir pushti karo.", walkthroughVoiceSingleCopy: "Tusi ik thaan ditti hai, is karke Kidhr isnu manzil samjhega. Safar da dhang chuno ate pushti karo; phir Kidhr shuruaat layi tuhadi location mangega.", walkthroughVoicePairCopy: "Kidhr ne shuruaat ate manzil dovein samajh laiyan. Dovein jaancho, safar da dhang chuno ate pushti karo.", walkthroughRouteTitle: "Apna raasta dekhein", walkthroughRouteCopy: "Map ate nirdesh dekho. Taiyaar hon te walkthrough poora karo."
    }
  },
  pa: {
    native: {
      welcomeEyebrow: "ਕਿੱਧਰ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ", welcomeTitle: "ਤੁਸੀਂ ਥਾਂ ਦੱਸੋ। ਰਸਤਾ ਅਸੀਂ ਲੱਭਾਂਗੇ।", languageDescription: "ਬੋਲੇ ਜਵਾਬਾਂ ਅਤੇ ਐਪ ਦੇ ਲਿਖਤ ਲਈ ਵੱਖ-ਵੱਖ ਭਾਸ਼ਾਵਾਂ ਚੁਣੋ।", continue: "ਅੱਗੇ ਜਾਓ",
      choiceTitle: "ਤੁਸੀਂ ਕਿੱਧਰ ਬਾਰੇ ਕਿਵੇਂ ਜਾਣਨਾ ਚਾਹੋਗੇ?", choiceDescription: "ਆਵਾਜ਼ ਵਾਲੀ ਉਦਾਹਰਨ ਨਾਲ ਸਿੱਖੋ, ਛੋਟੇ ਨਿਰਦੇਸ਼ ਪੜ੍ਹੋ, ਜਾਂ ਸਿੱਧਾ ਰਸਤਾ ਲੱਭੋ।", takeTour: "ਉਦਾਹਰਨ ਨਾਲ ਸਿੱਖੋ", readInstructions: "ਛੋਟੇ ਨਿਰਦੇਸ਼ ਪੜ੍ਹੋ", planRoute: "ਸਿੱਧਾ ਰਸਤਾ ਲੱਭੋ", changeLanguage: "ਭਾਸ਼ਾ ਬਦਲੋ",
      guideEyebrow: "ਛੋਟੇ ਨਿਰਦੇਸ਼", guideTitle: "ਕਿੱਧਰ ਤੁਹਾਡਾ ਰਸਤਾ ਕਿਵੇਂ ਲੱਭਦਾ ਹੈ", guideDescription: "ਜਾਣੀ-ਪਛਾਣੀ ਥਾਂ ਦਾ ਨਾਂ ਦੱਸਣ ਤੋਂ ਲੈ ਕੇ ਨਿਰਦੇਸ਼ ਵੇਖਣ ਤੱਕ ਦੇ ਕਦਮ ਜਾਣੋ।",
      searchTitle: "ਆਵਾਜ਼ ਨਾਲ ਸ਼ੁਰੂ ਕਰੋ", searchCopy: "ਸਿਰਫ਼ ਮੰਜ਼ਿਲ ਦਾ ਨਾਂ ਬੋਲੋ, ਜਿਵੇਂ ‘Darbar Sahib’, ਤਾਂ ਸ਼ੁਰੂਆਤ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਤੋਂ ਹੋਵੇਗੀ। ਜਾਂ ਦੋਵੇਂ ਥਾਵਾਂ ਬੋਲੋ: ‘Railway Station to Darbar Sahib।’ ਅੱਗੇ ਵਧਣ ਤੋਂ ਪਹਿਲਾਂ ਸਮਝੇ ਸ਼ਬਦ ਜਾਂਚੋ।",
      modeTitle: "ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ", modeCopy: "ਪੈਦਲ, ਸਾਈਕਲ, ਮੋਟਰਸਾਈਕਲ, ਸਕੂਟਰ, ਕਾਰ ਜਾਂ ਆਟੋ-ਰਿਕਸ਼ਾ, ਜਾਂ ਬੱਸ ਦਾ ਸੜਕ ਰਸਤਾ ਚੁਣੋ।",
      routeTitle: "ਰਸਤਾ ਵੇਖੋ, ਫਿਰ ਸ਼ੁਰੂ ਕਰੋ", routeCopy: "ਨਕਸ਼ੇ ਦੇ ਨਿਰਦੇਸ਼ ਲੈਣ ਲਈ ਬੇਨਤੀ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ। ਰਸਤਾ ਤਿਆਰ ਹੋਵੇ ਤਾਂ ਸ਼ੁਰੂ ਕਰੋ।",
      exampleLabel: "ਆਵਾਜ਼ ਵਾਲੀ ਉਦਾਹਰਨ", exampleCopy: "ਸਿਰਫ਼ ਮੰਜ਼ਿਲ ਦੱਸੋ ਤਾਂ ਸ਼ੁਰੂਆਤ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਤੋਂ ਹੋਵੇਗੀ; ਜਾਂ ਸ਼ੁਰੂਆਤ ਅਤੇ ਮੰਜ਼ਿਲ ਦੋਵੇਂ ਦੱਸੋ।", exampleVoiceHint: "‘Darbar Sahib’ ਬੋਲੋ ਤਾਂ ਸ਼ੁਰੂਆਤ ਤੁਹਾਡੀ ਲੋਕੇਸ਼ਨ ਤੋਂ ਹੋਵੇਗੀ। ਦੋਵੇਂ ਥਾਵਾਂ ਲਈ ਬੋਲੋ: ‘Railway Station to Darbar Sahib।’", exampleTypedHint: "ਆਵਾਜ਼ ਉਪਲਬਧ ਨਹੀਂ। ਹੇਠਾਂ ਸਿਰਫ਼ ਮੰਜ਼ਿਲ ਜਾਂ ਦੋਵੇਂ ਥਾਵਾਂ ਲਿਖੋ।", idleVoiceStatus: "ਆਵਾਜ਼ ਤਿਆਰ ਹੈ। ਬੋਲਣ ਲਈ ਮਾਈਕ ਦਬਾਓ ਜਾਂ ਹੇਠਾਂ ਬੇਨਤੀ ਲਿਖੋ।", transcriptExampleHint: "ਇੱਕ ਥਾਂ? ‘Darbar Sahib’ ਬੋਲੋ। ਦੋਵਾਂ ਲਈ: ‘Railway Station to Darbar Sahib।’", contributeExampleHint: "ਇੱਕ ਮੋੜ ਦੱਸ ਕੇ ਵੇਖੋ: ‘ਚੌਰਾਹੇ ਉੱਤੇ ਖੱਬੇ ਮੁੜੋ।’", closeGuide: "ਜਾਣਕਾਰੀ ਬੰਦ ਕਰੋ", tryExample: "ਆਵਾਜ਼ ਵਾਲੀ ਉਦਾਹਰਨ ਅਜ਼ਮਾਓ", planFromGuide: "ਸਿੱਧਾ ਰਸਤਾ ਲੱਭੋ", openGuide: "ਕਿੱਧਰ ਕਿਵੇਂ ਵਰਤਣਾ ਹੈ",
      walkthroughAriaLabel: "ਨਿਰਦੇਸ਼ਿਤ ਵਾਕਥਰੂ", walkthroughProgressLabel: "ਜਾਣਕਾਰੀ ਦੀ ਤਰੱਕੀ", walkthroughStepLabel: step => `ਕਦਮ ${step} / 3`, walkthroughExit: "ਵਾਕਥਰੂ ਤੋਂ ਬਾਹਰ ਜਾਓ", walkthroughFinish: "ਵਾਕਥਰੂ ਪੂਰਾ ਕਰੋ",
      walkthroughHomeTitle: "ਆਵਾਜ਼ ਨਾਲ ਸ਼ੁਰੂ ਕਰੋ", walkthroughHomeCopy: "ਸਿਰਫ਼ ਮੰਜ਼ਿਲ ਬੋਲੋ, ਜਿਵੇਂ ‘Darbar Sahib’, ਤਾਂ ਸ਼ੁਰੂਆਤ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਤੋਂ ਹੋਵੇਗੀ। ਜਾਂ ਦੋਵੇਂ ਥਾਵਾਂ ਬੋਲੋ: ‘Railway Station to Darbar Sahib।’", walkthroughTypedCopy: "ਬੇਨਤੀ ਵਾਲੇ ਖਾਨੇ ਵਿੱਚ ਸਿਰਫ਼ ਮੰਜ਼ਿਲ ਜਾਂ ਦੋਵੇਂ ਥਾਵਾਂ ਲਿਖੋ। ਪੁਸ਼ਟੀ ਤੋਂ ਬਾਅਦ ਇੱਕ ਮੰਜ਼ਿਲ ਲਈ ਮੌਜੂਦਾ ਲੋਕੇਸ਼ਨ ਵਰਤੀ ਜਾਵੇਗੀ।", walkthroughVoiceTitle: "ਜਾਂਚੋ ਅਤੇ ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ", walkthroughVoiceCopy: "ਲਿਖੇ ਸ਼ਬਦ ਅਤੇ ਮਿਲੀਆਂ ਥਾਵਾਂ ਵੇਖੋ, ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ, ਫਿਰ ਪੁਸ਼ਟੀ ਕਰੋ।", walkthroughVoiceSingleCopy: "ਤੁਸੀਂ ਇੱਕ ਥਾਂ ਦੱਸੀ ਹੈ, ਇਸ ਲਈ ਕਿੱਧਰ ਇਸਨੂੰ ਮੰਜ਼ਿਲ ਮੰਨੇਗਾ। ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣ ਕੇ ਪੁਸ਼ਟੀ ਕਰੋ; ਫਿਰ ਕਿੱਧਰ ਸ਼ੁਰੂਆਤ ਲਈ ਤੁਹਾਡੀ ਲੋਕੇਸ਼ਨ ਮੰਗੇਗਾ।", walkthroughVoicePairCopy: "ਕਿੱਧਰ ਨੇ ਸ਼ੁਰੂਆਤ ਅਤੇ ਮੰਜ਼ਿਲ ਦੋਵੇਂ ਸਮਝੀਆਂ ਹਨ। ਦੋਵੇਂ ਜਾਂਚੋ, ਸਫ਼ਰ ਦਾ ਢੰਗ ਚੁਣੋ ਅਤੇ ਪੁਸ਼ਟੀ ਕਰੋ।", walkthroughRouteTitle: "ਆਪਣਾ ਰਸਤਾ ਵੇਖੋ", walkthroughRouteCopy: "ਨਕਸ਼ਾ ਅਤੇ ਨਿਰਦੇਸ਼ ਵੇਖੋ। ਤਿਆਰ ਹੋਣ 'ਤੇ ਜਾਣਕਾਰੀ ਪੂਰੀ ਕਰੋ।"
    },
    roman: {
      welcomeEyebrow: "Kidhr vich tuhada swagat hai", welcomeTitle: "Tusi thaan dasso. Raah asi labhange.", languageDescription: "Bole jawab ate app de likhat layi vakh-vakh bhashavan chuno.", continue: "Agge jao",
      choiceTitle: "Tusi Kidhr bare kiven jaan-na chahoge?", choiceDescription: "Awaaz vali misaal naal sikho, chhote nirdesh parho, jaan sidha raah labho.", takeTour: "Misaal naal sikho", readInstructions: "Chhote nirdesh parho", planRoute: "Sidha raah labho", changeLanguage: "Bhasha badlo",
      guideEyebrow: "Chhote nirdesh", guideTitle: "Kidhr tuhada raah kiven labhda hai", guideDescription: "Jaani-pachhaani thaan da naa dassan ton lai ke nirdesh vekhan tak de kadam jaano.",
      searchTitle: "Awaaz naal shuru karo", searchCopy: "Sirf manzil bolein, jaise ‘Darbar Sahib’, to shuruaat aapki current location se hogi. Ya dono jagah bolein: ‘Railway Station to Darbar Sahib.’ Aage badhne se pehle samjhe gaye shabd dekhein.",
      modeTitle: "Safar da dhang chuno", modeCopy: "Paidal, cycle, motorcycle, scooter, car jaan auto-rickshaw, jaan bus da sadak raah chuno.",
      routeTitle: "Raah vekho, phir shuru karo", routeCopy: "Map de nirdesh lain layi benati di pushti karo. Raah tiyaar hove tan shuru karo.",
      exampleLabel: "Awaaz vali misaal", exampleCopy: "Sirf manzil dassoge tan shuruaat tuhadi current location ton hovegi; jaan shuruaat ate manzil dovein dasso.", exampleVoiceHint: "‘Darbar Sahib’ bolo tan shuruaat tuhadi current location ton hovegi. Dovein thavan layi bolo: ‘Railway Station to Darbar Sahib.’", exampleTypedHint: "Awaaz uplabdh nahin. Hethaan sirf manzil jaan dovein thavan likho.", idleVoiceStatus: "Awaaz taiyaar hai. Bolo tan mic dabao, jaan hethaan benati likho.", transcriptExampleHint: "Ik thaan? ‘Darbar Sahib’ bolo. Dovein layi: ‘Railway Station to Darbar Sahib.’", contributeExampleHint: "Mod dass ke vekho: ‘Hall Gate te khabbe muro, phir agle chauraha tak jao.’", closeGuide: "Jaankari band karo", tryExample: "Awaaz vali misaal azmao", planFromGuide: "Sidha raah labho", openGuide: "Kidhr kiven vartna hai",
      walkthroughAriaLabel: "Guided walkthrough", walkthroughProgressLabel: "Walkthrough progress", walkthroughStepLabel: step => `KADAM ${step} / 3`, walkthroughExit: "Walkthrough ton bahar niklo", walkthroughFinish: "Walkthrough poora karo",
      walkthroughHomeTitle: "Awaaz naal shuru karo", walkthroughHomeCopy: "Sirf manzil bolo, jaise ‘Darbar Sahib’, tan shuruaat tuhadi current location ton hovegi. Ya dovein thavan bolo: ‘Railway Station to Darbar Sahib.’", walkthroughTypedCopy: "Request box vich sirf manzil jaan dovein thavan likho. Pushti ton baad ik manzil layi current location varti jaavegi.", walkthroughVoiceTitle: "Jaancho ate safar da dhang chuno", walkthroughVoiceCopy: "Likhe shabd ate miliyan thavan vekho, safar da dhang chuno, phir pushti karo.", walkthroughVoiceSingleCopy: "Tusi ik thaan ditti hai, is karke Kidhr isnu manzil samjhega. Safar da dhang chuno ate pushti karo; phir Kidhr shuruaat layi tuhadi location mangega.", walkthroughVoicePairCopy: "Kidhr ne shuruaat ate manzil dovein samajh laiyan. Dovein jaancho, safar da dhang chuno ate pushti karo.", walkthroughRouteTitle: "Apna raah vekho", walkthroughRouteCopy: "Map ate nirdesh vekho. Tiyaar hon te jaankari poori karo."
    }
  }
};

Object.assign(onboardingCopy.en, {
  walkthroughTryIt: "You’re ready. Try a route of your own below."
});
Object.assign(onboardingCopy.hi.native, {
  walkthroughTryIt: "अब आपकी बारी: नीचे अपना रास्ता खोजें।"
});
Object.assign(onboardingCopy.pa.native, {
  walkthroughTryIt: "ਹੁਣ ਤੁਹਾਡੀ ਵਾਰੀ: ਹੇਠਾਂ ਆਪਣਾ ਰਸਤਾ ਲੱਭੋ।"
});

function flowText(key, values = {}, language = state.textLang) {
  const selected = language === "en" ? flowCopy.en : flowCopy[language]?.native || flowCopy.en;
  const value = selected[key] ?? flowCopy.en[key];
  return typeof value === "function" ? value(values) : value;
}

function preferredSpeechLanguage(language = state.speechLang) {
  return language === "pa" ? "pa-IN" : language === "hi" ? "hi-IN" : "en-IN";
}

const supportedLanguages = new Set(["en", "hi", "pa"]);
const legacyLanguage = localStorage.getItem("kidhr-lang");
const initialTextLanguage = localStorage.getItem("kidhr-text-lang") || legacyLanguage || "en";
const initialSpeechLanguage = localStorage.getItem("kidhr-speech-lang") || legacyLanguage || "en";

const state = {
  textLang: supportedLanguages.has(initialTextLanguage) ? initialTextLanguage : "en",
  speechLang: supportedLanguages.has(initialSpeechLanguage) ? initialSpeechLanguage : "en",
  welcomeStage: "language",
  guideReturnFocus: null,
  walkthroughActive: false,
  walkthroughStep: 0,
  travelMode: initialTravelMode,
  routeGeometry: null,
  routeOrigin: null,
  routeDestination: null,
  routeAvailable: false,
  routePreviewConfirmed: false,
  routeRequestId: 0,
  routeLoadId: 0,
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
  spokenRouteLanguage: "en-US",
  spokenRouteAvailable: false,
  geocodeCache: new Map(),
  lastGeocodeAt: 0,
  unrecognizedEndpoint: null,
  maps: {},
  navStep: 0,
  navigationStatus: "idle",
  recoveryOpen: false,
  navigationMapFocus: false,
  navigationLocation: null,
  requestMode: "unknown",
  editingEndpoint: null,
  catalogStartPlace: null,
  deferredInstall: null,
  deviceUser: localStorage.getItem("kidhr-user") || crypto.randomUUID()
};
localStorage.setItem("kidhr-user", state.deviceUser);

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const localizedTextNodes = new WeakMap();
const localizedAttributes = new WeakMap();

function sourceForLocalizedText(value) {
  for (const language of ["hi", "pa"]) {
    for (const [source, translation] of Object.entries(window.KIDHR_LOCALES?.[language] || {})) {
      if (translation === value) return source;
    }
  }
  for (const key of Object.keys(flowCopy.en)) {
    if (flowCopy.hi?.native?.[key] === value || flowCopy.pa?.native?.[key] === value) {
      const english = flowCopy.en[key];
      if (typeof english === "string") return english;
    }
  }
  for (const [key, english] of Object.entries(copy.en)) {
    if (copy.hi[key] === value || copy.pa[key] === value) return english;
  }
  return value;
}

function translateUiText(source, language = state.textLang) {
  const canonical = sourceForLocalizedText(source);
  if (language === "en") return canonical;
  const direct = window.KIDHR_LOCALES?.[language]?.[canonical];
  if (direct) return direct;
  for (const key of Object.keys(flowCopy.en)) {
    if (flowCopy.en[key] === canonical) return flowText(key, {}, language);
  }
  for (const [key, english] of Object.entries(copy.en)) {
    if (english === canonical) return copy[language]?.[key] || canonical;
  }
  const dynamic = translateDynamicUiText(canonical, language);
  if (dynamic) return dynamic;
  return canonical;
}

function translateDynamicUiText(source, language) {
  const hi = language === "hi";
  const match = source.match(/^(.+) to (.+)$/);
  if (match) return hi ? `${match[1]} से ${match[2]} तक` : `${match[1]} ਤੋਂ ${match[2]} ਤੱਕ`;
  const catalogCount = source.match(/^(\d+) of (\d+) prominent places$/);
  if (catalogCount) return hi ? `${catalogCount[1]} में से ${catalogCount[2]} प्रमुख जगहें` : `${catalogCount[1]} ਵਿੱਚੋਂ ${catalogCount[2]} ਮੁੱਖ ਥਾਵਾਂ`;
  const allPlaces = source.match(/^(\d+) prominent places$/);
  if (allPlaces) return hi ? `${allPlaces[1]} प्रमुख जगहें` : `${allPlaces[1]} ਮੁੱਖ ਥਾਵਾਂ`;
  const claimCount = source.match(/^(\d+) routes? to check$/);
  if (claimCount) return hi ? `${claimCount[1]} रास्तों की जाँच करें` : `${claimCount[1]} ਰਸਤਿਆਂ ਦੀ ਜਾਂਚ ਕਰੋ`;
  const submissionCount = source.match(/^(\d+) route submissions?$/);
  if (submissionCount) return hi ? `${submissionCount[1]} रास्ते भेजे गए` : `${submissionCount[1]} ਰਸਤੇ ਭੇਜੇ ਗਏ`;
  const selectedStart = source.match(/^Start selected: (.+)\. Choose a destination to plan both places\.$/);
  if (selectedStart) return hi ? `${selectedStart[1]} से शुरुआत चुनी। दोनों जगहों का रास्ता बनाने के लिए मंज़िल चुनें।` : `${selectedStart[1]} ਤੋਂ ਸ਼ੁਰੂਆਤ ਚੁਣੀ। ਦੋਵੇਂ ਥਾਵਾਂ ਦਾ ਰਸਤਾ ਬਣਾਉਣ ਲਈ ਮੰਜ਼ਿਲ ਚੁਣੋ।`;
  const startSelected = source.match(/^Start (.+) selected$/);
  if (startSelected) return hi ? `${startSelected[1]} से शुरुआत चुनी` : `${startSelected[1]} ਤੋਂ ਸ਼ੁਰੂਆਤ ਚੁਣੀ`;
  const setStart = source.match(/^Set (.+) as start$/);
  if (setStart) return hi ? `${setStart[1]} को शुरुआत बनाएँ` : `${setStart[1]} ਨੂੰ ਸ਼ੁਰੂਆਤ ਬਣਾਓ`;
  const useDestination = source.match(/^Use (.+) as destination$/);
  if (useDestination) return hi ? `${useDestination[1]} को मंज़िल बनाएँ` : `${useDestination[1]} ਨੂੰ ਮੰਜ਼ਿਲ ਬਣਾਓ`;
  const confirmPlace = source.match(/^Confirm (.+) for the full request$/);
  if (confirmPlace) return hi ? `पूरे अनुरोध के लिए ${confirmPlace[1]} की पुष्टि करें` : `ਪੂਰੀ ਬੇਨਤੀ ਲਈ ${confirmPlace[1]} ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ`;
  const stairCount = source.match(/^This mapped route includes (\d+) stair segments?\. No accessible alternative has been returned\.$/);
  if (stairCount) return hi ? `इस नक्शे वाले रास्ते में सीढ़ियों के ${stairCount[1]} खंड हैं। कोई सुलभ विकल्प नहीं मिला।` : `ਇਸ ਨਕਸ਼ੇ ਵਾਲੇ ਰਸਤੇ ਵਿੱਚ ਪੌੜੀਆਂ ਦੇ ${stairCount[1]} ਹਿੱਸੇ ਹਨ। ਕੋਈ ਪਹੁੰਚਯੋਗ ਹੋਰ ਰਸਤਾ ਨਹੀਂ ਮਿਲਿਆ।`;
  const routeCheck = source.match(/^Checking mapped (.+) routes before enabling route actions\.$/);
  if (routeCheck) return hi ? `रास्ते के विकल्प खोलने से पहले नक्शे पर ${routeCheck[1]} रास्तों की जाँच हो रही है।` : `ਰਸਤੇ ਦੇ ਵਿਕਲਪ ਚਾਲੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਨਕਸ਼ੇ ਉੱਤੇ ${routeCheck[1]} ਰਸਤਿਆਂ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ।`;
  const routeName = source.match(/^◌ (.+) route$/);
  if (routeName) return hi ? `◌ ${routeName[1]} का रास्ता` : `◌ ${routeName[1]} ਰਸਤਾ`;
  return "";
}

function formatRouteTitle(origin, destination, language = state.textLang) {
  if (language === "hi") return `${origin} से ${destination} तक`;
  if (language === "pa") return `${origin} ਤੋਂ ${destination} ਤੱਕ`;
  return `${origin} to ${destination}`;
}

function formatRouteMode(mode, language = state.textLang) {
  return `${localizedTravelModeText(mode, "routeName", language)} ${translateUiText("route", language)}`;
}

function formatRouteDuration(minutes, language = state.textLang) {
  const value = Math.max(1, Math.round(minutes));
  if (language === "hi") return `${value} मिनट`;
  if (language === "pa") return `${value} ਮਿੰਟ`;
  return `${value} min`;
}

function formatRouteDistance(kilometers, language = state.textLang) {
  const value = Number(kilometers).toFixed(1);
  if (language === "hi") return `${value} किमी`;
  if (language === "pa") return `${value} ਕਿ.ਮੀ.`;
  return `${value} km`;
}

function formatRouteDescription(mode, contexts = "", language = state.textLang) {
  const travel = localizedTravelModeText(mode, "routeName", language);
  if (language === "hi") {
    return contexts
      ? `नक्शे की पहचान वाली जगहों तक ${travel} रास्ता। अनुरोध का संदर्भ: ${contexts}।`
      : `OpenStreetMap की सड़कों और रास्तों से ${travel} मार्ग और मोड़ के निर्देश।`;
  }
  if (language === "pa") {
    return contexts
      ? `ਨਕਸ਼ੇ ਦੀਆਂ ਪਛਾਣ ਵਾਲੀਆਂ ਥਾਵਾਂ ਤੱਕ ${travel} ਰਸਤਾ। ਬੇਨਤੀ ਦਾ ਸੰਦਰਭ: ${contexts}।`
      : `OpenStreetMap ਦੀਆਂ ਸੜਕਾਂ ਅਤੇ ਰਾਹਾਂ ਤੋਂ ${travel} ਰਸਤਾ ਅਤੇ ਮੋੜਾਂ ਦੇ ਨਿਰਦੇਸ਼।`;
  }
  return contexts
    ? `Mapped ${travel.toLowerCase()} route to the landmark anchors. Request context: ${contexts}.`
    : `${travel} route and turn instructions from mapped OpenStreetMap roads and paths.`;
}

function shouldSkipLocalization(node) {
  const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  return Boolean(element?.closest(".map, .map-attribution, [data-provider-text], [data-user-content]"));
}

function localizeAppText(root = document.body) {
  if (!root || !window.KIDHR_LOCALES) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (shouldSkipLocalization(node)) continue;
    const previous = localizedTextNodes.get(node);
    const current = node.nodeValue;
    const source = previous && current === previous.rendered ? previous.source : sourceForLocalizedText(current.trim());
    const trimmed = source.trim();
    if (!trimmed) continue;
    const leading = source.match(/^\s*/)?.[0] || "";
    const trailing = source.match(/\s*$/)?.[0] || "";
    const translated = `${leading}${translateUiText(trimmed)}${trailing}`;
    if (node.nodeValue !== translated) node.nodeValue = translated;
    localizedTextNodes.set(node, { source, rendered: translated });
  }
  const elements = root.nodeType === Node.ELEMENT_NODE ? [root, ...root.querySelectorAll("*")] : [...root.querySelectorAll("*")];
  for (const element of elements) {
    if (shouldSkipLocalization(element)) continue;
    for (const attribute of ["aria-label", "aria-description", "placeholder", "title", "alt", "content"]) {
      if (!element.hasAttribute(attribute)) continue;
      const current = element.getAttribute(attribute);
      const previous = localizedAttributes.get(element)?.[attribute];
      const source = previous && current === previous.rendered ? previous.source : sourceForLocalizedText(current);
      const translated = translateUiText(source);
      if (current !== translated) element.setAttribute(attribute, translated);
      const saved = localizedAttributes.get(element) || {};
      saved[attribute] = { source, rendered: translated };
      localizedAttributes.set(element, saved);
    }
  }
}

function watchLocalizedContent() {
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "childList") {
        record.addedNodes.forEach(node => {
          if (node.nodeType === Node.TEXT_NODE) {
            if (shouldSkipLocalization(node)) return;
            const rawSource = node.nodeValue;
            const source = sourceForLocalizedText(rawSource.trim());
            const translated = `${rawSource.match(/^\s*/)?.[0] || ""}${translateUiText(source)}${rawSource.match(/\s*$/)?.[0] || ""}`;
            if (rawSource !== translated) node.nodeValue = translated;
            localizedTextNodes.set(node, { source: rawSource, rendered: translated });
          } else if (node.nodeType === Node.ELEMENT_NODE && !shouldSkipLocalization(node)) localizeAppText(node);
        });
      } else if (record.type === "attributes") localizeAppText(record.target);
      else if (record.type === "characterData") localizeAppText(record.target.parentElement);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-label", "aria-description", "placeholder", "title", "alt", "content"] });
}

function currentOnboardingCopy() {
  if (state.textLang === "en") return onboardingCopy.en;
  return onboardingCopy[state.textLang]?.native || onboardingCopy.en;
}

function welcomeTitleForSpeechLanguage() {
  return state.speechLang === "en"
    ? onboardingCopy.en.welcomeTitle
    : onboardingCopy[state.speechLang]?.roman?.welcomeTitle || onboardingCopy.en.welcomeTitle;
}

function updateOnboardingCopy() {
  const copy = currentOnboardingCopy();
  $("#welcome-eyebrow").textContent = copy.welcomeEyebrow;
  $("#welcome-title").textContent = state.welcomeStage === "language" ? welcomeTitleForSpeechLanguage() : copy.choiceTitle;
  $("#welcome-description").textContent = state.welcomeStage === "language" ? copy.languageDescription : copy.choiceDescription;
  $("#begin-btn").textContent = copy.continue;
  $("#welcome-tour-button").textContent = copy.takeTour;
  $("#welcome-read-button").textContent = copy.readInstructions;
  $("#welcome-plan-button").textContent = copy.planRoute;
  $("#welcome-back-button").textContent = copy.changeLanguage;
  $("#guide-eyebrow").textContent = copy.guideEyebrow;
  $("#guide-title").textContent = copy.guideTitle;
  $("#guide-description").textContent = copy.guideDescription;
  $("#guide-step-search-title").textContent = copy.searchTitle;
  $("#guide-step-search-copy").textContent = copy.searchCopy;
  $("#guide-step-mode-title").textContent = copy.modeTitle;
  $("#guide-step-mode-copy").textContent = copy.modeCopy;
  $("#guide-step-route-title").textContent = copy.routeTitle;
  $("#guide-step-route-copy").textContent = copy.routeCopy;
  $("#guide-example-label").textContent = copy.exampleLabel;
  $("#guide-example-copy").textContent = copy.exampleCopy;
  $("#home-voice-example").textContent = copy.exampleVoiceHint;
  $("#transcript-voice-example").textContent = copy.transcriptExampleHint;
  const homeVoiceStatus = $("#home-voice-status");
  if (!["listening", "processing", "ready", "denied", "error"].includes(homeVoiceStatus.dataset.state)) {
    const voiceAvailable = !$("#home-mic").disabled;
    homeVoiceStatus.textContent = voiceAvailable ? copy.idleVoiceStatus : copy.exampleTypedHint;
    homeVoiceStatus.classList.toggle("error", !voiceAvailable);
    homeVoiceStatus.dataset.state = voiceAvailable ? "idle" : "unsupported";
  }
  $("#guide-close").textContent = copy.closeGuide;
  $("#guide-sample").textContent = copy.tryExample;
  $("#guide-plan").textContent = copy.planFromGuide;
  $("#open-guide").textContent = copy.openGuide;
  $("#walkthrough-exit").textContent = copy.walkthroughExit;
  $("#walkthrough-finish").textContent = copy.walkthroughFinish;
  $("#walkthrough-coach").setAttribute("aria-label", copy.walkthroughAriaLabel);
  $("#walkthrough-completion-copy").textContent = copy.walkthroughTryIt;
  if (state.walkthroughActive) renderWalkthrough($(".view.active")?.dataset.screen || "home");
}

function setWelcomeStage(stage) {
  state.welcomeStage = stage;
  $("#welcome-language-step").hidden = stage !== "language";
  $("#welcome-choice-step").hidden = stage !== "choice";
  updateOnboardingCopy();
  (stage === "language" ? $("#welcome-speech-language") : $("#welcome-tour-button"))?.focus();
}

function openProductTour(returnFocus = $("#find-input")) {
  state.guideReturnFocus = returnFocus;
  $(".app-shell").inert = true;
  $("#product-tour").hidden = false;
  requestAnimationFrame(() => $(".guide-card").focus());
}

function closeProductTour({ restoreFocus = true } = {}) {
  $("#product-tour").hidden = true;
  $(".app-shell").inert = false;
  if (restoreFocus) (state.guideReturnFocus?.isConnected ? state.guideReturnFocus : $("#find-input")).focus();
  state.guideReturnFocus = null;
}

function finishFirstRun() {
  $("#welcome").hidden = true;
  $(".app-shell").hidden = false;
  $(".app-shell").inert = false;
  localStorage.setItem("kidhr-welcomed", "yes");
  updateTextLanguage(false);
}

function renderWalkthrough(viewName) {
  const coach = $("#walkthrough-coach");
  if (!state.walkthroughActive) {
    coach.hidden = true;
    return;
  }
  const copy = currentOnboardingCopy();
  const stepForView = { home: 1, voice: 2, route: 3 };
  const step = stepForView[viewName];
  if (!step) {
    state.walkthroughActive = false;
    coach.hidden = true;
    return;
  }
  state.walkthroughStep = step;
  $("#walkthrough-step-label").textContent = copy.walkthroughStepLabel(step);
  $("#walkthrough-step-title").textContent = step === 1 ? copy.walkthroughHomeTitle : step === 2 ? copy.walkthroughVoiceTitle : copy.walkthroughRouteTitle;
  const requestStepCopy = state.requestMode === "current"
    ? copy.walkthroughVoiceSingleCopy
    : ["mapped", "lookup"].includes(state.requestMode) ? copy.walkthroughVoicePairCopy : copy.walkthroughVoiceCopy;
  $("#walkthrough-step-copy").textContent = step === 1
    ? (!$("#home-mic").disabled ? copy.walkthroughHomeCopy : copy.walkthroughTypedCopy)
    : step === 2 ? requestStepCopy : copy.walkthroughRouteCopy;
  const progress = $("#walkthrough-progress");
  progress.setAttribute("aria-label", copy.walkthroughProgressLabel);
  progress.setAttribute("aria-valuenow", String(step));
  $("#walkthrough-progress-fill").style.width = `${(step / 3) * 100}%`;
  $("#walkthrough-finish").hidden = step !== 3;
  coach.hidden = false;
}

function endGuidedWalkthrough({ restoreFocus = true, completed = false } = {}) {
  state.walkthroughActive = false;
  $("#walkthrough-coach").hidden = true;
  if (completed) {
    const input = $("#find-input");
    input.value = "";
    setFieldError(input, $("#find-error"));
    parseRequest("", { announce: false, navigate: false });
    showView("home");
    $("#walkthrough-completion").hidden = false;
    requestAnimationFrame(() => input.focus());
    return;
  }
  if (restoreFocus) {
    const activeView = $(".view.active")?.dataset.screen;
    const target = activeView === "home" ? $("#home-mic") : activeView === "voice" ? $("#confirm-route") : activeView === "places" ? $("#places-search") : $("#route-title");
    target?.focus();
  }
}

function startGuidedWalkthrough() {
  prepareVoiceHandoff({ guided: true });
}

function startGuideExample() {
  closeProductTour({ restoreFocus: false });
  prepareVoiceHandoff();
}

function prepareVoiceHandoff({ guided = false } = {}) {
  state.walkthroughActive = guided;
  state.walkthroughStep = guided ? 1 : 0;
  $("#walkthrough-coach").hidden = !guided;
  const input = $("#find-input");
  input.value = "";
  setFieldError(input, $("#find-error"));
  parseRequest("", { announce: false, navigate: false });
  showView("home");
  const copy = currentOnboardingCopy();
  const voiceAvailable = !$("#home-mic").disabled;
  const status = $("#home-voice-status");
  status.textContent = voiceAvailable ? copy.idleVoiceStatus : copy.exampleTypedHint;
  status.classList.toggle("error", !voiceAvailable);
  status.dataset.state = voiceAvailable ? "idle" : "unsupported";
  (voiceAvailable ? $("#home-mic") : $("#find-input")).focus();
}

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

function showSpeechUnavailable() {
  const message = state.speechLang === "pa" ? "punjabiSpeechUnavailable" : "speechUnavailable";
  $("#speech-unavailable-message").textContent = flowText(message);
  $("#speech-unavailable-dismiss").textContent = flowText("speechDismiss");
  $("#speech-unavailable").hidden = false;
}

function hideSpeechUnavailable() {
  $("#speech-unavailable").hidden = true;
}

function updateSpeechUnavailableCopy() {
  if (!$("#speech-unavailable").hidden) showSpeechUnavailable();
}

function setFieldError(input, error, message = "") {
  input.setAttribute("aria-invalid", String(Boolean(message)));
  error.textContent = message;
  error.hidden = !message;
}

function setRouteActions({ canStart = false, canShare = false, reason = "" } = {}) {
  $("#start-navigation").disabled = !canStart;
  $("#share-route").disabled = !canShare;
  const message = reason || (canStart
    ? "Route steps and sharing are available."
    : canShare ? "The mapped route can be shared, but route steps are unavailable." : "A mapped route must load before these actions are available.");
  $("#route-action-help").textContent = translateUiText(message);
}

function updateTravelModeControl() {
  const uiCopy = state.textLang === "en" ? travelModeUiCopy.en : travelModeUiCopy[state.textLang].native;
  const routeSelect = $("#travel-mode-select");
  routeSelect.value = state.travelMode;
  routeSelect.disabled = state.routePreviewConfirmed || state.navigationStatus === "active";
  $("#travel-mode-label").textContent = uiCopy.label;
  $("#travel-mode-placeholder").textContent = uiCopy.placeholder;
  $("#travel-mode-help").textContent = uiCopy.help;
  $$("option[data-travel-mode]").forEach(option => {
    option.textContent = localizedTravelModeText(option.dataset.travelMode);
  });
  const contributionSelect = $("#contrib-mode");
  if (!contributionSelect.value) contributionSelect.value = state.travelMode;
}

function renderRoutePreview() {
  const confirmed = state.routePreviewConfirmed;
  $("#route-empty").hidden = confirmed;
  $("#route-content").hidden = !confirmed;
}

let speechRequestSequence = 0;
let activeSpokenAudio = null;
let activeSpokenAudioUrl = null;
let activeSpokenAudioSource = null;
let activeSpokenRequestController = null;
let speechAudioContext = null;

function clearActiveSpokenAudio() {
  if (activeSpokenRequestController) {
    activeSpokenRequestController.abort();
    activeSpokenRequestController = null;
  }
  if (activeSpokenAudio) {
    activeSpokenAudio.pause();
    activeSpokenAudio.removeAttribute("src");
    activeSpokenAudio = null;
  }
  if (activeSpokenAudioSource) {
    try { activeSpokenAudioSource.stop(); } catch (_) {}
    activeSpokenAudioSource = null;
  }
  if (activeSpokenAudioUrl) {
    URL.revokeObjectURL(activeSpokenAudioUrl);
    activeSpokenAudioUrl = null;
  }
}

function unlockSpeechPlayback() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return;
  try {
    speechAudioContext ||= new AudioContextConstructor();
    if (speechAudioContext.state === "suspended") speechAudioContext.resume().catch(() => {});
  } catch (_) {}
}

function speakWithBrowser(spokenMessage, speechLanguage, speechLocale, onError, onStart, onEnd) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    onError?.();
    return false;
  }
  const utterance = new SpeechSynthesisUtterance(spokenMessage);
  utterance.lang = speechLocale;
  let settled = false;
  let voiceWaitTimeout;
  const matchingVoice = () => {
    const voices = speechSynthesis.getVoices();
    return voices.find(voice => voice.lang.toLocaleLowerCase() === speechLocale.toLocaleLowerCase())
      || voices.find(voice => voice.lang.toLocaleLowerCase().startsWith(speechLocale.slice(0, 2).toLocaleLowerCase()))
      || null;
  };
  const finishVoiceWait = () => {
    speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
    window.clearTimeout(voiceWaitTimeout);
  };
  const handleFailure = () => {
    if (settled) return;
    settled = true;
    finishVoiceWait();
    onError?.();
  };
  const start = voice => {
    if (settled) return;
    settled = true;
    finishVoiceWait();
    utterance.voice = voice;
    utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") onError?.();
    };
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    try {
      speechSynthesis.speak(utterance);
    } catch (_) {
      onError?.();
    }
  };
  const handleVoicesChanged = () => {
    const voice = matchingVoice();
    if (voice) start(voice);
    else if (speechLanguage === "en" && speechSynthesis.getVoices().length) start(null);
  };
  const voice = matchingVoice();
  if (voice || speechLanguage === "en" && speechSynthesis.getVoices().length) {
    start(voice);
    return true;
  }
  speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);
  voiceWaitTimeout = window.setTimeout(() => {
    if (speechLanguage === "en" && speechSynthesis.getVoices().length) start(null);
    else handleFailure();
  }, 2500);
  handleVoicesChanged();
  return true;
}

function speak(message, { onError, onEnd } = {}) {
  const speechLanguage = state.speechLang;
  const speechLocale = preferredSpeechLanguage(speechLanguage);
  const translatedMessage = translateUiText(String(message), speechLanguage);
  const spokenMessage = normalizeSpokenBrandName(translatedMessage, speechLanguage, spokenPlaceNamesForSpeech());
  const requestId = ++speechRequestSequence;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  clearActiveSpokenAudio();

  let browserFallbackStarted = false;
  let speechFinished = false;
  let timeoutId;
  const finishSpeech = () => {
    if (requestId !== speechRequestSequence || speechFinished) return;
    speechFinished = true;
    window.clearTimeout(timeoutId);
    clearActiveSpokenAudio();
    onEnd?.();
  };
  const reportSpeechUnavailable = () => {
    showSpeechUnavailable();
    onError?.();
  };
  const speechPlaybackStarted = () => {
    window.clearTimeout(timeoutId);
    hideSpeechUnavailable();
  };
  const useBrowserVoice = () => {
    if (requestId !== speechRequestSequence || browserFallbackStarted || speechFinished) return;
    window.clearTimeout(timeoutId);
    browserFallbackStarted = true;
    clearActiveSpokenAudio();
    speakWithBrowser(spokenMessage, speechLanguage, speechLocale, reportSpeechUnavailable, hideSpeechUnavailable, finishSpeech);
  };

  if (speechLanguage === "pa") {
    useBrowserVoice();
    return true;
  }

  const requestController = new AbortController();
  activeSpokenRequestController = requestController;
  timeoutId = window.setTimeout(useBrowserVoice, 12000);
  fetch("/api/speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: spokenMessage, language: speechLanguage }),
    signal: requestController.signal
  }).then(response => {
    if (!response.ok) throw new Error("Speech synthesis is unavailable");
    return response.blob();
  }).then(audioBlob => {
    if (requestId !== speechRequestSequence || browserFallbackStarted || speechFinished) return;
    if (!audioBlob.size) throw new Error("Speech synthesis returned no audio");
    activeSpokenRequestController = null;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (AudioContextConstructor) {
      unlockSpeechPlayback();
      audioBlob.arrayBuffer().then(data => speechAudioContext.decodeAudioData(data)).then(decodedAudio => {
        if (requestId !== speechRequestSequence || browserFallbackStarted || speechFinished) return;
        const startAudio = () => {
          if (requestId !== speechRequestSequence || browserFallbackStarted || speechFinished) return;
          if (speechAudioContext.state !== "running") {
            useBrowserVoice();
            return;
          }
          const source = speechAudioContext.createBufferSource();
          source.buffer = decodedAudio;
          source.connect(speechAudioContext.destination);
          source.onended = () => {
            finishSpeech();
          };
          activeSpokenAudioSource = source;
          source.start();
          speechPlaybackStarted();
        };
        if (speechAudioContext.state === "suspended") speechAudioContext.resume().then(startAudio).catch(useBrowserVoice);
        else startAudio();
      }).catch(() => playSpokenAudioElement(audioBlob, requestId, speechPlaybackStarted, useBrowserVoice, finishSpeech));
      return;
    }
    return playSpokenAudioElement(audioBlob, requestId, speechPlaybackStarted, useBrowserVoice, finishSpeech);
  }).catch(error => {
    if (requestId !== speechRequestSequence || browserFallbackStarted || speechFinished) return;
    console.warn("Speech endpoint request failed.", error);
    window.clearTimeout(timeoutId);
    useBrowserVoice();
  });
  return true;
}

function spokenPlaceNamesForSpeech() {
  const names = places.flatMap(place => [place.name, ...(place.alias || "").split("·").map(alias => alias.trim())]);
  const addPlace = value => {
    if (typeof value === "string") {
      names.push(value);
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const key of ["name", "alias", "display_name", "title", "detail", "spokenTitle", "spokenDetail"]) {
      if (typeof value[key] === "string") names.push(...value[key].split("·").map(part => part.trim()));
    }
  };
  for (const value of [state.routeOrigin, state.routeDestination, state.catalogStartPlace, state.unrecognizedEndpoint, state.originQuery, state.destinationQuery, state.requestText, ...state.originCandidates, ...state.destinationCandidates, ...state.navigationSteps]) {
    addPlace(value);
  }
  return [...new Set(names.filter(name => name && /(?:\bkidhr\b|किद्धर|ਕਿੱਧਰ)/iu.test(name)))];
}

function playSpokenAudioElement(audioBlob, requestId, onStart, onFailure, finishSpeech) {
  if (requestId !== speechRequestSequence) return;
  activeSpokenAudioUrl = URL.createObjectURL(audioBlob);
  const audio = new Audio(activeSpokenAudioUrl);
  activeSpokenAudio = audio;
  audio.onended = finishSpeech;
  audio.onerror = onFailure;
  return audio.play().then(() => {
    if (requestId === speechRequestSequence) onStart();
  }).catch(() => {
    if (requestId === speechRequestSequence) onFailure();
  });
}

function showView(name, updateHash = true) {
  clearToast();
  $("#navigation-announcement").textContent = "";
  if (name !== "navigate" && state.navigationStatus === "arrived") state.navigationStatus = "idle";
  if (name !== "navigate") {
    clearRecovery();
    state.navigationLocation = null;
  }
  $$(".view").forEach(view => view.classList.toggle("active", view.dataset.screen === name));
  const navView = name === "voice" ? "home" : name;
  $$('[data-view]').forEach(button => {
    const selected = button.dataset.view === navView;
    button.classList.toggle("active", selected);
    if (button.closest("nav")) selected ? button.setAttribute("aria-current", "page") : button.removeAttribute("aria-current");
  });
  if (updateHash) history.replaceState(null, "", `#${name}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "route") {
    renderRoutePreview();
    if (state.routePreviewConfirmed) setTimeout(() => initMap("route-map"), 40);
  }
  if (name === "places") renderPlaceCatalog();
  if (name === "navigate") {
    renderNavigation();
    if (state.navigationStatus === "active") setTimeout(() => initMap("nav-map"), 40);
  }
  if (state.walkthroughActive) renderWalkthrough(name);
}

function renderStaticData() {
  $("#nearby-list").innerHTML = getHomePlaceEntries().map(({ place, index }) => `<button class="place-item" data-place-index="${index}"><span class="place-icon">${escapeHtml(place.icon || "⌖")}</span><span><strong>${escapeHtml(place.name)}</strong><small>${escapeHtml(translateUiText(place.category || "Prominent Amritsar place"))}</small></span><span>›</span></button>`).join("");
  $("#prompt-grid").innerHTML = prompts.map((prompt, index) => `<button class="prompt-chip${index >= 4 ? " extra-example" : ""}"${index >= 4 ? " hidden" : ""}>“${prompt}”</button>`).join("");
  renderMemory(memory);
}

function getHomePlaceEntries() {
  return homePlaceNames.map(name => {
    const index = places.findIndex(place => normalizePlaceText(place.name) === normalizePlaceText(name));
    return index >= 0 ? { place: places[index], index } : null;
  }).filter(Boolean);
}

function renderCatalogPlaceCard(place, index, nameCount) {
  const mapSource = place.osmId ? "OpenStreetMap map point" : (place.coordinateSource || "Curated map point");
  const detail = [place.category ? translateUiText(place.category) : "", translateUiText("Curated starter place"), translateUiText(mapSource), nameCount > 1 ? (place.locationHint || `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`) : ""]
    .filter(Boolean).map(escapeHtml).join(" · ");
  const sourceUrl = place.sourceUrl || (place.osmType && place.osmId ? `https://www.openstreetmap.org/${place.osmType}/${place.osmId}` : "");
  const sourceLink = sourceUrl ? ` · <a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(translateUiText("Place source"))}</a>` : "";
  const aliases = (place.alias || "").split("·").map(alias => alias.trim()).filter(Boolean).slice(0, 2);
  const selected = state.catalogStartPlace === place;
  const startLabel = selected ? `Start ${place.name} selected` : `Set ${place.name} as start`;
  const destinationLabel = `Use ${place.name} as destination`;
  return `<article class="place-catalog-card" aria-labelledby="catalog-place-${index}"><div class="place-catalog-copy"><h2 id="catalog-place-${index}">${escapeHtml(place.name)}</h2><p>${detail}${sourceLink}</p>${aliases.length ? `<p class="place-catalog-alias">${escapeHtml(translateUiText("Also known as"))} ${escapeHtml(aliases.join(" · "))}</p>` : ""}</div><div class="place-catalog-actions"><button class="btn secondary${selected ? " selected" : ""}" type="button" data-catalog-action="start" data-place-index="${index}" aria-label="${escapeHtml(translateUiText(startLabel))}" aria-pressed="${selected}">${escapeHtml(translateUiText(selected ? "Start selected" : "Set as start"))}</button><button class="btn primary" type="button" data-catalog-action="destination" data-place-index="${index}" aria-label="${escapeHtml(translateUiText(destinationLabel))}">${escapeHtml(translateUiText("Use as destination"))}</button></div></article>`;
}

function renderPlaceCatalog() {
  const query = normalizePlaceText($("#places-search").value);
  const nameCounts = new Map();
  places.forEach(place => {
    const key = normalizePlaceText(place.name);
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });
  const matches = places.map((place, index) => ({ place, index })).filter(({ place }) => {
    const searchable = normalizePlaceText(`${place.name} ${place.alias || ""} ${place.category || ""} ${place.locationHint || ""}`);
    return !query || searchable.includes(query);
  });
  const countText = matches.length === places.length
    ? `${places.length.toLocaleString()} prominent places`
    : `${matches.length.toLocaleString()} of ${places.length.toLocaleString()} prominent places`;
  $("#places-count").textContent = translateUiText(countText);
  const startStatus = state.catalogStartPlace
    ? `Start selected: ${state.catalogStartPlace.name}. Choose a destination to plan both places.`
    : "Choose a destination to start from your current location, or set a start first for a from-to route.";
  $("#places-start-status").textContent = translateUiText(startStatus);
  $("#clear-catalog-start").hidden = !state.catalogStartPlace;
  $("#places-empty").hidden = matches.length > 0;
  $("#places-list").innerHTML = matches.map(({ place, index }) => renderCatalogPlaceCard(place, index, nameCounts.get(normalizePlaceText(place.name)))).join("");
  $("#places-empty-recovery").replaceChildren();
  if (!matches.length && query) renderLocationRecovery($("#places-empty-recovery"), { endpoint: "catalog", place: $("#places-search").value.trim() });
}

function useCatalogPlace(place) {
  const origin = state.catalogStartPlace;
  if (origin && origin.lat === place.lat && origin.lng === place.lng) {
    toast("Choose different start and destination places.");
    return;
  }
  state.catalogStartPlace = null;
  const request = origin ? `${origin.name} to ${place.name}` : place.name;
  parseRequest(request, { originPlaceOverride: origin, destinationPlaceOverride: place });
}

function renderMemory(items, unknownPhrase = "") {
  const grid = $("#memory-grid");
  if (items.length) {
    grid.innerHTML = items.map(item => `<article class="memory-card"><span class="memory-type">${escapeHtml(translateUiText("PROTOTYPE MEMORY"))} · ${escapeHtml(translateUiText(item.type))}</span><h2>${escapeHtml(item.was)}</h2><span>${escapeHtml(translateUiText("was / is known as"))}</span><div class="now"><span>⌖</span><strong>${escapeHtml(item.now)}</strong></div><p>${escapeHtml(translateUiText(item.note))}</p></article>`).join("");
    return;
  }
  grid.innerHTML = `<article class="memory-card"><span class="memory-type">${escapeHtml(translateUiText("NO MATCH YET"))}</span><h2>${escapeHtml(translateUiText("Try another local name"))}</h2><p>${escapeHtml(translateUiText("Your search is still in the box."))}</p><div id="memory-location-recovery"></div></article>`;
  if (unknownPhrase) renderLocationRecovery($("#memory-location-recovery"), { endpoint: "memory", place: unknownPhrase });
}

function requestReadback(language = state.textLang) {
  const origin = state.requestMode === "current" ? flowText("currentLocationLabel", {}, language) : endpointLabel(state.routeOrigin, "origin", language);
  const destination = endpointLabel(state.routeDestination, "destination", language) || state.destinationQuery || translateUiText("your destination", language);
  const lang = language;
  if (state.requestMode === "unknown") {
    if (!state.requestText) return copy[lang].confirm;
    return flowText("locationRecoveryPrompt", { place: state.requestText }, language);
  }
  if (state.requestMode === "unavailable") {
    const found = endpointLabel(state.routeDestination, "destination", language) || destination;
    if (lang === "hi") return `${found} मिला। रास्ता खोजने के लिए शुरुआती जगह भी बताइए।`;
    if (lang === "pa") return `${found} ਮਿਲਿਆ। ਰਸਤਾ ਲੱਭਣ ਲਈ ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਵੀ ਦੱਸੋ।`;
    return `I found ${found}. Tell me the starting place to find a route.`;
  }
  const modePhrase = localizedTravelModeText(state.travelMode, "phrase", language);
  if (state.requestMode === "current") {
    if (!modePhrase) return flowText("singleDestinationReadback", { destination }, language);
    return flowText("singleDestinationModeReadback", { destination, mode: modePhrase }, language);
  }
  if (!modePhrase) return flowText("pairReadback", { origin, destination }, language);
  if (lang === "hi") return `क्या ${origin} से ${destination} तक ${modePhrase} रास्ता ढूँढूँ?`;
  if (lang === "pa") return `${origin} ਤੋਂ ${destination} ਤੱਕ ${modePhrase} ਰਸਤਾ ਲੱਭਾਂ?`;
  return `Find a route from ${origin} to ${destination} ${modePhrase}. Is that right?`;
}

function refreshReadback(shouldSpeak = false) {
  const readback = requestReadback();
  $("#readback").textContent = readback;
  if (shouldSpeak) speak(requestReadback(state.speechLang));
  return readback;
}

function syncTranscriptEdit() {
  const editedRequest = $("#transcript").value.trim();
  if (!state.requestText || !editedRequest || editedRequest === state.requestText) return false;
  $("#find-input").value = editedRequest;
  parseRequest(editedRequest, { announce: false });
  return true;
}

function endpointLabel(place, side, language = state.textLang) {
  const query = side === "origin" ? state.originQuery : state.destinationQuery;
  if (!place) {
    const missing = side === "origin" ? "Starting point" : "Destination";
    return query || translateUiText(missing, language);
  }
  if (place.source === "GPS") return flowText("currentLocationLabel", {}, language);
  const context = side === "origin" ? state.originContext : state.destinationContext;
  return `${place.name}${context ? ` · ${context}` : ""}`;
}

function parseRequest(query, { announce = true, navigate = true, preserveRoutePreview = false, originPlaceOverride = null, destinationPlaceOverride = null } = {}) {
  const previousUnrecognizedEndpoint = preserveRoutePreview ? state.unrecognizedEndpoint : null;
  state.routePreviewConfirmed = Boolean(preserveRoutePreview && state.routePreviewConfirmed);
  $("#route-empty-description").textContent = "Search for places, choose how you’re travelling, and confirm to see route details.";
  updateTravelModeControl();
  state.routeRequestId += 1;
  $("#place-choices").replaceChildren();
  $("#voice-location-recovery").replaceChildren();
  $("#voice-location-recovery").hidden = true;
  $("#confirm-route").hidden = false;
  $(".alias-note").hidden = false;
  const text = query.trim();
  const routeFiller = new Set([
    "i", "m", "my", "your", "am", "are", "was", "and", "want", "need", "go", "get", "take", "me", "you", "find", "show", "visit", "reach", "the", "a", "an", "to", "at", "please", "route", "way", "directions", "direction", "how", "what", "can", "could", "would", "like",
    "sri", "shri", "sahib", "ji", "tak", "paidal", "walking", "walk", "raasta", "rasta", "jana", "jaana", "hai", "kidhar", "where", "is", "it",
    "by", "from", "via", "ride", "riding", "drive", "driving", "road", "car", "auto", "rickshaw", "motorcycle", "motorbike", "scooter", "moped", "bicycle", "bike", "cycle", "cycling", "bus",
    "तक", "पैदल", "कृपया", "कहाँ", "है", "जी", "साहिब", "श्री", "से", "कार", "ऑटो", "रिक्शा", "मोटरसाइकिल", "स्कूटर", "मोपेड", "बस", "साइकिल", "मुझे", "जाना", "जाओ", "चलो", "चाहिए", "मैं", "चाहता", "चाहती", "हूँ",
    "ਤੱਕ", "ਤਕ", "ਪੈਦਲ", "ਕਿਰਪਾ", "ਕਿੱਥੇ", "ਹੈ", "ਜੀ", "ਸਾਹਿਬ", "ਸ੍ਰੀ", "ਨਾਲ", "ਰਾਹੀਂ", "ਕਾਰ", "ਆਟੋ", "ਰਿਕਸ਼ਾ", "ਮੋਟਰਸਾਈਕਲ", "ਸਕੂਟਰ", "ਮੋਪੇਡ", "ਬੱਸ", "ਸਾਈਕਲ", "ਮੈਨੂੰ", "ਜਾਣਾ", "ਜਾਓ", "ਚੱਲੋ", "ਚਾਹੀਦਾ", "ਮੈਂ", "ਚਾਹੁੰਦਾ", "ਚਾਹੁੰਦੀ", "ਹਾਂ"
  ]);
  const hasEndpointWords = value => normalizePlaceText(value).split(" ").some(word => !routeFiller.has(word));
  const hasPlaceOverrides = Boolean(originPlaceOverride || destinationPlaceOverride);
  const catalogEndpoints = hasPlaceOverrides ? null : findCatalogRouteEndpoints(text);
  const leadingFrom = text.match(/\bfrom\s+(.+?)\s+(?:to|ton)\s+(.+)$/i);
  const fromPhrase = leadingFrom ? null : text.match(/^(.+?)\s+from\s+(.+)$/i);
  const split = leadingFrom || fromPhrase ? null : [...text.matchAll(/\s+(?:ton|to|se|से|ਤੋਂ)\s+/giu)]
    .reverse().find(match => hasEndpointWords(text.slice(0, match.index)) && hasEndpointWords(text.slice(match.index + match[0].length))) || null;
  const originMention = catalogEndpoints?.origin || null;
  const destinationMention = catalogEndpoints?.destination || null;
  const originText = hasPlaceOverrides ? originPlaceOverride?.name || "" : catalogEndpoints ? originMention ? text.slice(originMention.start, originMention.end) : "" : leadingFrom ? leadingFrom[1].trim() : fromPhrase ? fromPhrase[2].trim() : split ? text.slice(0, split.index).trim() : "";
  const destinationText = hasPlaceOverrides ? destinationPlaceOverride?.name || "" : catalogEndpoints ? text.slice(destinationMention.start, destinationMention.end) : leadingFrom ? leadingFrom[2].trim() : fromPhrase ? fromPhrase[1].trim() : split ? text.slice(split.index + split[0].length).trim() : text;
  const originStart = hasPlaceOverrides ? (originText ? text.indexOf(originText) : -1) : catalogEndpoints ? originMention?.start ?? -1 : leadingFrom ? text.indexOf(leadingFrom[1]) : fromPhrase ? text.lastIndexOf(originText) : split ? 0 : -1;
  const destinationStart = hasPlaceOverrides ? Math.max(0, text.lastIndexOf(destinationText)) : catalogEndpoints ? destinationMention.start : leadingFrom ? text.lastIndexOf(destinationText) : fromPhrase ? 0 : split ? split.index + split[0].length : 0;
  const matchPlace = value => {
    const normalized = normalizePlaceText(value);
    const matches = placeSearchEntries.filter(({ key }) => ` ${normalized} `.includes(` ${key} `));
    const exactMatches = matches.filter(({ key }) => key === normalized);
    const relevantMatches = exactMatches.length ? exactMatches : matches;
    const uniquePlaces = [...new Map(relevantMatches.map(match => [`${match.place.osmType || "curated"}/${match.place.osmId || match.place.name}`, match.place])).values()];
    const longest = relevantMatches.sort((a, b) => b.key.length - a.key.length)[0];
    const context = longest ? ` ${normalized} `.replace(` ${longest.key} `, " ").replace(/\s+/g, " ").trim() : "";
    const meaningfulContext = context.split(" ").filter(word => !routeFiller.has(word)).join(" ").trim();
    if (uniquePlaces.length > 1) return { candidates: uniquePlaces, context: "", needsConfirmation: true };
    return { candidates: meaningfulContext ? [] : uniquePlaces, context: meaningfulContext ? context : "", needsConfirmation: Boolean(meaningfulContext) };
  };
  const originMatch = originText
    ? originPlaceOverride ? { candidates: [originPlaceOverride], context: "", needsConfirmation: false } : matchPlace(originText)
    : { candidates: [], context: "", needsConfirmation: false };
  const destinationMatch = destinationPlaceOverride
    ? { candidates: [destinationPlaceOverride], context: "", needsConfirmation: false }
    : matchPlace(destinationText);
  const originPlace = originMatch.candidates.length === 1 ? originMatch.candidates[0] : null;
  const destinationPlace = destinationMatch.candidates.length === 1 ? destinationMatch.candidates[0] : null;
  const currentLocationRequested = !originText || ["my location", "my current location", "current location", "current position", "here", "where i am", "meri location", "meri jagah", "मेरी लोकेशन", "मेरा वर्तमान स्थान", "मेरी जगह", "मेरी मौजूदा लोकेशन", "मेरी मौजूदा जगह", "ਇੱਥੇ", "ਮੇਰੀ ਲੋਕੇਸ਼ਨ", "ਮੇਰੀ ਮੌਜੂਦਾ ਥਾਂ", "ਮੇਰੀ ਜਗ੍ਹਾ"].includes(originText.toLocaleLowerCase().trim());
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
  state.spokenRouteAvailable = false;
  Object.values(state.maps).forEach(syncRouteMap);
  state.requestMode = state.routeAvailable ? "mapped" : currentLocationRequested && destinationText ? "current" : originText && destinationText ? "lookup" : originPlace || destinationPlace ? "unavailable" : "unknown";
  state.unrecognizedEndpoint = state.requestMode === "unknown" ? "request" : previousUnrecognizedEndpoint;
  const origin = currentLocationRequested ? flowText("currentLocationLabel") : originPlace?.name || (originText || "Your starting point is not identified");
  const destination = destinationPlace?.name || destinationText || "Destination not identified";
  $("#transcript").value = text;
  $("#origin-value").textContent = originPlace ? endpointLabel(originPlace, "origin") : origin;
  $("#destination-value").textContent = destinationPlace ? endpointLabel(destinationPlace, "destination") : destination;
  const aliasTitle = $(".alias-note strong");
  const aliasCopy = $(".alias-note span");
  if (state.requestMode === "mapped") {
    aliasTitle.textContent = flowText("placesMatched");
    aliasCopy.textContent = flowText("placesMatchedDetail");
    refreshReadback();
    $("#confirm-route").textContent = flowText("confirm");
    $("#voice-state").textContent = flowText("ready");
  } else if (state.requestMode === "lookup") {
    aliasTitle.textContent = flowText("pairLookupTitle");
    aliasCopy.textContent = flowText("pairLookupDetail");
    refreshReadback();
    $("#confirm-route").textContent = flowText("searchMap");
    $("#voice-state").textContent = flowText("ready");
  } else if (state.requestMode === "current") {
    aliasTitle.textContent = flowText("singleDestinationTitle");
    aliasCopy.textContent = flowText("singleDestinationDetail", { destination });
    refreshReadback();
    $("#confirm-route").textContent = flowText("singleDestinationConfirm");
    $("#voice-state").textContent = flowText("ready");
  } else if (state.requestMode === "unavailable") {
    aliasTitle.textContent = translateUiText("Place matched");
    aliasCopy.textContent = translateUiText("I found one place, but need both a start and destination to calculate a route.");
    refreshReadback();
    $("#confirm-route").textContent = translateUiText("Edit request");
    $("#voice-state").textContent = translateUiText("Place not recognised");
  } else {
    $(".alias-note").hidden = true;
    refreshReadback();
    $("#confirm-route").textContent = flowText("teachLocalRoute");
    $("#voice-state").textContent = translateUiText("Place not recognised");
    renderLocationRecovery($("#voice-location-recovery"), { endpoint: "request", place: text || destination, includeTeach: false });
  }
  if (preserveRoutePreview && state.routePreviewConfirmed && previousUnrecognizedEndpoint && state.requestMode !== "unknown") {
    state.unrecognizedEndpoint = previousUnrecognizedEndpoint;
    const missing = previousUnrecognizedEndpoint === "origin" ? state.originQuery : state.destinationQuery;
    renderLocationRecovery($("#place-choices"), { endpoint: previousUnrecognizedEndpoint, place: missing });
  }
  if (navigate) showView("voice");
  if (announce) speak(requestReadback(state.speechLang));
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
    viewbox: "74.50,31.80,75.02,31.50",
    bounded: "1"
  });
  $("#route-status").textContent = state.requestMode === "current"
    ? flowText("searchingSingleDestination", { destination: state.destinationQuery })
    : flowText("searchingBothPlaces");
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
      const isProviderResult = Boolean(place.osmId);
      if (isProviderResult) button.append(document.createTextNode(place.name));
      const detail = place.osmId
        ? [place.category, place.positionType === "bbox-center" ? "OSM bounding-box center" : "mapped point"].filter(Boolean).join(" · ")
        : place.alias;
      if (isProviderResult && detail) {
        const providerDetail = document.createElement("span");
        providerDetail.dataset.providerText = "true";
        providerDetail.textContent = ` · ${detail}`;
        button.append(providerDetail);
      } else {
        button.textContent = detail ? `${place.name} · ${detail}` : place.name;
      }
      container.append(button);
    });
  });
}

function renderLocationRecovery(container, { endpoint, place, includeTeach = true }) {
  container.replaceChildren();
  container.hidden = false;
  const card = document.createElement("section");
  card.className = "location-recovery-card";
  card.setAttribute("role", "group");
  const prompt = document.createElement("p");
  prompt.setAttribute("role", "status");
  prompt.textContent = flowText("locationRecoveryPrompt", { place: place || state.requestText || flowText("placeNotRecognized") });
  const actions = document.createElement("div");
  actions.className = "location-recovery-actions";
  const recoveryActions = [
    ["voice", flowText("repeatLocationByVoice")],
    ["text", flowText("editLocationByText")]
  ];
  if (includeTeach) recoveryActions.push(["teach", flowText("teachLocalRoute")]);
  recoveryActions.forEach(([action, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn secondary";
    button.dataset.locationRecoveryAction = action;
    button.dataset.locationEndpoint = endpoint;
    button.dataset.locationRecoveryPlace = place || "";
    if (endpoint === "memory") button.setAttribute("data-unknown-phrase", place || "");
    button.disabled = action === "voice" && $("#voice-mic").disabled;
    button.textContent = label;
    actions.append(button);
  });
  card.append(prompt, actions);
  container.append(card);
}

function openTeachRoute({ origin: originOverride, destination: destinationOverride } = {}) {
  const origin = originOverride ?? (state.originQuery === "My location" ? "" : state.originQuery);
  const destination = destinationOverride ?? (state.destinationQuery || state.requestText);
  $("#contrib-origin").value = origin;
  $("#contrib-destination").value = destination;
  setFieldError($("#contrib-origin"), $("#contrib-origin-error"));
  setFieldError($("#contrib-destination"), $("#contrib-destination-error"));
  showView("contribute");
  (origin ? $("#contrib-destination") : $("#contrib-origin")).focus();
}

function handleLocationRecoveryAction(button) {
  const endpoint = button.dataset.locationEndpoint || state.unrecognizedEndpoint || "request";
  const place = button.dataset.locationRecoveryPlace || button.dataset.unknownPhrase || "";
  if (endpoint === "catalog" || endpoint === "memory") {
    if (button.dataset.locationRecoveryAction === "teach") {
      openTeachRoute({ origin: "", destination: place });
      return;
    }
    $("#find-input").value = place;
    showView("home");
    if (button.dataset.locationRecoveryAction === "voice") {
      $("#home-voice-status").textContent = flowText("repeatRoutePrompt");
      ($("#home-mic").disabled ? $("#find-input") : $("#home-mic")).focus();
    } else {
      $("#find-input").focus();
    }
    return;
  }
  state.unrecognizedEndpoint = endpoint;
  if (button.dataset.locationRecoveryAction === "voice") {
    showView("voice");
    $("#transcript-voice-status").textContent = flowText("repeatRoutePrompt");
    $("#voice-mic").focus();
    return;
  }
  if (button.dataset.locationRecoveryAction === "text") {
    showView("voice");
    if (endpoint !== "request" && state.requestMode !== "unknown") {
      $(`[data-edit-detail="${endpoint}"]`).click();
    } else {
      $("#transcript").focus();
      $("#transcript").select();
    }
    return;
  }
  if (button.dataset.locationRecoveryAction === "teach") openTeachRoute();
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
  const disclosure = $("#preview-steps-disclosure");
  list.replaceChildren();
  steps.forEach(step => {
    const item = document.createElement("li");
    const content = document.createElement("span");
    const title = document.createElement("strong");
    const detail = document.createElement("small");
    const source = document.createElement("small");
    source.className = "step-source";
    source.textContent = translateUiText(step.source || "Mapped route data");
    title.textContent = step.title;
    detail.textContent = step.detail;
    title.dataset.providerText = "true";
    detail.dataset.providerText = "true";
    content.append(title, detail, source);
    item.append(content);
    list.append(item);
  });
  disclosure.hidden = steps.length === 0;
  disclosure.open = false;
  $("#route-summary-cues").textContent = `${steps.length}`;
}

function renderRouteDisclosure(maneuvers = []) {
  const canUseStairs = ["pedestrian", "bicycle"].includes(state.travelMode);
  const stairManeuvers = canUseStairs ? maneuvers.filter(maneuver => maneuver.type === 40 || /\bstairs?\b/i.test(maneuver.instruction || "")) : [];
  $("#route-warning").hidden = stairManeuvers.length === 0;
  $("#route-warning-text").textContent = !stairManeuvers.length ? "" : state.textLang === "hi"
    ? `इस नक्शे वाले रास्ते में सीढ़ियों के ${stairManeuvers.length} खंड हैं। कोई सुलभ विकल्प नहीं मिला।`
    : state.textLang === "pa"
      ? `ਇਸ ਨਕਸ਼ੇ ਵਾਲੇ ਰਸਤੇ ਵਿੱਚ ਪੌੜੀਆਂ ਦੇ ${stairManeuvers.length} ਹਿੱਸੇ ਹਨ। ਕੋਈ ਪਹੁੰਚਯੋਗ ਹੋਰ ਰਸਤਾ ਨਹੀਂ ਮਿਲਿਆ।`
      : `This mapped route includes ${stairManeuvers.length} stair ${stairManeuvers.length === 1 ? "segment" : "segments"}. No accessible alternative has been returned.`;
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
  $("#route-status").textContent = state.requestMode === "current"
    ? flowText("searchingSingleDestination", { destination: state.destinationQuery })
    : flowText("searchingBothPlaces");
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
    if (state.requestMode === "current") {
      $("#route-status").textContent = flowText("requestingLocation");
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
      const endpoint = !state.originCandidates.length ? "origin" : "destination";
      const missing = endpoint === "origin" ? state.originQuery : state.destinationQuery;
      state.unrecognizedEndpoint = endpoint;
      $("#route-status").textContent = flowText("placeNotFound", { place: missing });
      $("#route-badge").textContent = "Place not found";
      renderLocationRecovery($("#place-choices"), { endpoint, place: missing });
      speak(flowText("locationRecoveryPrompt", { place: missing }, state.speechLang));
      return;
    }
    if (state.originCandidates.length === 1 && !state.originNeedsConfirmation) state.routeOrigin = state.originCandidates[0];
    if (state.destinationCandidates.length === 1 && !state.destinationNeedsConfirmation) state.routeDestination = state.destinationCandidates[0];
    renderPlaceChoices();
    Object.values(state.maps).forEach(syncRouteMap);
    const hasAmbiguity = state.originCandidates.length > 1 || state.destinationCandidates.length > 1 || state.originNeedsConfirmation || state.destinationNeedsConfirmation;
    if (hasAmbiguity) {
      $("#route-status").textContent = flowText("confirmPins");
      $("#route-badge").textContent = "Choose map pins";
      return;
    }
    if (state.routeOrigin.lat === state.routeDestination.lat && state.routeOrigin.lng === state.routeDestination.lng) {
      $("#route-status").textContent = flowText("samePlace");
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
      $("#route-status").textContent = flowText("placeNotFound", { place: state.destinationQuery });
      $("#route-badge").textContent = "Place not found";
      state.unrecognizedEndpoint = "destination";
      setRouteActions({ reason: "No route is available until the destination is identified." });
      renderLocationRecovery($("#place-choices"), { endpoint: "destination", place: state.destinationQuery });
      speak(flowText("locationRecoveryPrompt", { place: state.destinationQuery }, state.speechLang));
      return;
    } else if (error.kind === "location-denied") {
      $("#route-status").textContent = flowText("locationDenied", { destination: endpointLabel(state.routeDestination, "destination") });
      $("#route-badge").textContent = "Location denied";
    } else if (error.kind === "location-unavailable") {
      $("#route-status").textContent = flowText("locationUnavailable", { destination: endpointLabel(state.routeDestination, "destination") });
      $("#route-badge").textContent = "Location unavailable";
    } else {
      $("#route-status").textContent = flowText("mapNetwork");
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
  const routeLoadId = ++state.routeLoadId;
  const origin = state.routeOrigin;
  const destination = state.routeDestination;
  const mode = travelModes[state.travelMode];
  if (!state.routeAvailable || !origin || !destination || !mode) return;
  state.spokenRouteAvailable = false;
  $("#route-distance").textContent = "—";
  $("#route-time").textContent = "—";
  $("#route-status").textContent = flowText("checking");
  setRouteActions({ reason: `Checking mapped ${localizedTravelModeText(state.travelMode, "routeName").toLowerCase()} routes before enabling route actions.` });
  $("#preview-steps-disclosure").hidden = true;
  $("#route-warning").hidden = true;
  $("#route-title").textContent = formatRouteTitle(endpointLabel(origin, "origin"), endpointLabel(destination, "destination"));
  $("#route-description").textContent = formatRouteDescription(state.travelMode);
  $("#route-key-start").textContent = endpointLabel(origin, "origin");
  $("#route-key-end").textContent = endpointLabel(destination, "destination");
  if (state.originContext || state.destinationContext) {
    $("#route-description").textContent = formatRouteDescription(state.travelMode, [state.originContext, state.destinationContext].filter(Boolean).join(" → "));
  }
  $("#route-badge").textContent = formatRouteMode(state.travelMode);
  $("#route-badge").className = "state-pill";
  const routeLocale = language => language === "hi" ? "hi-IN" : language === "pa" ? "pa-IN" : "en-US";
  const request = {
    locations: [{ lat: origin.lat, lon: origin.lng }, { lat: destination.lat, lon: destination.lng }],
    costing: mode.costing,
    units: "kilometers",
    language: routeLocale(state.textLang)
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
    if (requestId !== state.routeRequestId || routeLoadId !== state.routeLoadId) return;
    const leg = data.trip?.legs?.[0];
    const summary = data.trip?.summary;
    if (!leg || !summary || !leg.shape) throw new Error("No route path was returned");
    const coordinates = Array.isArray(leg.shape?.coordinates)
      ? leg.shape.coordinates.map(([lng, lat]) => [lat, lng])
      : typeof leg.shape === "string" ? decodeRouteShape(leg.shape) : [];
    if (coordinates.length < 2) throw new Error("No route path was returned");
    state.routeGeometry = coordinates;
    const maneuvers = leg.maneuvers || [];
    state.routeInstructionLanguage = instructionLanguage;
    let spokenManeuvers = maneuvers;
    let spokenInstructionLanguage = instructionLanguage;
    state.spokenRouteAvailable = instructionLanguage.slice(0, 2) === state.speechLang;
    if (!state.spokenRouteAvailable) {
      const spokenRequest = { ...request, language: routeLocale(state.speechLang) };
      try {
        const spokenResponse = await fetch(`https://valhalla1.openstreetmap.de/route?json=${encodeURIComponent(JSON.stringify(spokenRequest))}`);
        if (spokenResponse.ok) {
          const spokenData = await spokenResponse.json();
          if (requestId !== state.routeRequestId || routeLoadId !== state.routeLoadId) return;
          const localizedManeuvers = spokenData.trip?.legs?.[0]?.maneuvers;
          if (Array.isArray(localizedManeuvers) && localizedManeuvers.length === maneuvers.length) {
            spokenManeuvers = localizedManeuvers;
            spokenInstructionLanguage = spokenRequest.language;
            state.spokenRouteAvailable = true;
          }
        }
      } catch (_) {}
    }
    state.spokenRouteLanguage = spokenInstructionLanguage;
    const maneuverSteps = maneuvers.map((maneuver, index) => {
      const distance = maneuver.length > 0 ? formatManeuverDistance(maneuver.length) : null;
      const spokenManeuver = spokenManeuvers[index];
      return {
        title: maneuver.instruction || "Continue along the mapped route",
        detail: distance ? `For ${distance.display}.` : "",
        spokenTitle: state.spokenRouteAvailable ? spokenManeuver.instruction || null : null,
        spokenDetail: distance ? localizedSpokenDistance(distance, state.speechLang) : "",
        source: "Mapped route data"
      };
    });
    state.activeRouteSteps = maneuverSteps;
    if (state.navigationStatus === "active") {
      state.navigationSteps = maneuverSteps.map(step => ({ ...step }));
      state.navStep = Math.min(state.navStep, Math.max(0, state.navigationSteps.length - 1));
      updateNavigation();
    }
    renderRouteDisclosure(maneuvers);
    renderRouteSteps(state.activeRouteSteps);
    $("#route-distance").textContent = formatRouteDistance(summary.length);
    $("#route-time").textContent = formatRouteDuration(summary.time / 60);
    $("#route-status").textContent = instructionLanguage === "en-US" && state.textLang !== "en"
      ? flowText("englishFallback")
      : flowText("mappedLoaded");
    setRouteActions({ canStart: Boolean(state.activeRouteSteps.length), canShare: true });
    if (!state.activeRouteSteps.length) {
      $("#route-status").textContent = "The mapped route is available, but turn-by-turn instructions were not returned. You can view and share the route.";
      setRouteActions({ canShare: true });
    }
    Object.values(state.maps).forEach(drawRoute);
  } catch (error) {
    if (requestId !== state.routeRequestId || routeLoadId !== state.routeLoadId) return;
    const networkFailure = error instanceof TypeError;
    $("#route-status").textContent = networkFailure ? flowText("networkRoute") : flowText("routeUnavailable");
    $("#route-badge").textContent = networkFailure ? "Network failure" : "Routing unavailable";
    $("#route-badge").className = "state-pill";
    setRouteActions({ reason: "Routing failed, so there is no route to start or share." });
    addRouteAction(flowText("retryRoute"), loadMappedRoute);
  }
}

function formatManeuverDistance(lengthKm) {
  const meters = lengthKm * 1000;
  if (meters < 100) {
    const value = Math.round(meters);
    return {
      display: `${value} m`,
      spoken: `${value} ${value === 1 ? "metre" : "metres"}`
    };
  }
  const value = Number(lengthKm.toFixed(1));
  return {
    display: `${value.toFixed(1)} km`,
    spoken: `${value.toFixed(1)} ${value === 1 ? "kilometre" : "kilometres"}`
  };
}

function localizedSpokenDistance(distance, language) {
  if (language === "en") return `For ${distance.spoken}.`;
  const [, amount = "", unit = ""] = distance.spoken.match(/([\d.]+)\s*(.+)/) || [];
  if (language === "hi") return `अगले निर्देश तक ${amount} ${unit.includes("kilometre") ? "किलोमीटर" : "मीटर"}।`;
  return `ਅਗਲੇ ਨਿਰਦੇਸ਼ ਤੱਕ ${amount} ${unit.includes("kilometre") ? "ਕਿਲੋਮੀਟਰ" : "ਮੀਟਰ"}।`;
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
    const markerLabel = `${index === 0 ? "Start" : "Destination"}: ${place.name}${context ? ` · ${context}` : ""}`;
    const marker = L.marker([place.lat, place.lng], { title: markerLabel, alt: markerLabel }).addTo(map).bindPopup(markerLabel);
    map.kidhrLayers.push(marker);
  });
  candidatePins.forEach(place => {
      const markerLabel = `Map match: ${place.name}`;
      const marker = L.marker([place.lat, place.lng], { title: markerLabel, alt: markerLabel }).addTo(map).bindPopup(markerLabel);
      map.kidhrLayers.push(marker);
    });
  if (map.getContainer().id === "nav-map" && state.navigationLocation) {
    const marker = L.circleMarker([state.navigationLocation.lat, state.navigationLocation.lng], { radius: 9, color: "#16352d", fillColor: "#f0a33a", fillOpacity: 1, weight: 3 }).addTo(map).bindPopup("Your location (one-time check)");
    map.kidhrLayers.push(marker);
  }
  if (state.routeGeometry?.length) {
    const line = L.polyline(state.routeGeometry, { color: "#16352d", weight: 6, opacity: .9 }).addTo(map);
    map.kidhrLayers.push(line);
    const bounds = line.getBounds();
    if (map.getContainer().id === "nav-map" && state.navigationLocation) bounds.extend([state.navigationLocation.lat, state.navigationLocation.lng]);
    map.fitBounds(bounds, { padding: [30, 30] });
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
    if (help) help.textContent = stateName === "starting" ? "Starting…" : stateName === "listening" ? copy[state.speechLang].listen : defaultHelp;
  };

  const startRecognition = () => {
    if (!isHeld) return;
    recognition = new Recognition();
    recognition.lang = preferredSpeechLanguage();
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
      toast(translateUiText(copy.en.listen, state.textLang));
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
    nextRecognition.lang = preferredSpeechLanguage();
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

function updateTextLanguage(announce = true) {
  if (!supportedLanguages.has(state.textLang)) state.textLang = "en";
  localStorage.setItem("kidhr-text-lang", state.textLang);
  document.documentElement.lang = state.textLang;
  $("#text-language-select").value = state.textLang;
  $("#welcome-text-language").value = state.textLang;
  localizeAppText();
  updateOnboardingCopy();
  updateSpeechUnavailableCopy();
  updateTravelModeControl();
  if (state.routePreviewConfirmed) {
    $("#origin-value").textContent = endpointLabel(state.routeOrigin, "origin");
    $("#destination-value").textContent = endpointLabel(state.routeDestination, "destination");
    refreshReadback();
  } else {
    parseRequest(state.requestText || $("#transcript").value, { announce: false, navigate: false });
  }
  updateNavigationControls();
  renderClaims();
  renderMemory(memory);
  if ($(".view.active")?.dataset.screen === "places") renderPlaceCatalog();
  if (state.routePreviewConfirmed && state.routeAvailable) loadMappedRoute();
  else if (state.navigationStatus === "active") renderNavigation();
  localizeAppText();
  if (!announce) return;
  const message = "App text language updated.";
  toast(translateUiText(message, state.textLang));
  speak(translateUiText(message, state.speechLang));
}

function updateSpeechLanguage(announce = true) {
  if (!supportedLanguages.has(state.speechLang)) state.speechLang = "en";
  localStorage.setItem("kidhr-speech-lang", state.speechLang);
  $("#speech-language-select").value = state.speechLang;
  $("#welcome-speech-language").value = state.speechLang;
  updateSpeechUnavailableCopy();
  updateOnboardingCopy();
  if (state.routePreviewConfirmed && state.routeAvailable) loadMappedRoute();
  if (!announce) return;
  const message = "Spoken language updated.";
  toast(translateUiText(message, state.textLang));
  speak(translateUiText(message, state.speechLang));
}

function updateNavigationControls() {
  $("#repeat-step span").textContent = flowText("repeat");
  $("#wrong-way span").textContent = flowText("wrong");
  $("#pause-nav span").textContent = flowText("pause");
  $("#stop-nav span").textContent = flowText("stop");
  $("#repeat-step").setAttribute("aria-label", flowText("repeat"));
  $("#wrong-way").setAttribute("aria-label", flowText("wrong"));
  $("#pause-nav").setAttribute("aria-label", flowText("pause"));
  $("#stop-nav").setAttribute("aria-label", flowText("stop"));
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
  $("#step-count").textContent = flowText("step", { current: state.navStep + 1, total: steps.length });
  $("#next-step span").textContent = state.navStep === steps.length - 1 ? flowText("finish") : flowText("next");
  $("#next-step").setAttribute("aria-label", $("#next-step span").textContent);
  $("#nav-audio-status").textContent = "";
  const spokenInstruction = navigationSpeechText(step);
  if (!spokenInstruction) {
    $("#nav-audio-status").textContent = flowText("audioUnavailable");
    speak("Turn-by-turn audio isn't available in the spoken language you selected.");
    return;
  }
  speak(spokenInstruction, {
    onError: () => { $("#nav-audio-status").textContent = flowText("audioUnavailable"); }
  });
}

function navigationSpeechText(step) {
  if (!state.spokenRouteAvailable || !step.spokenTitle) return "";
  const title = state.speechLang === "en" ? expandDistanceUnitsForSpeech(step.spokenTitle) : step.spokenTitle;
  const detail = step.spokenDetail || "";
  return [title, detail].filter(Boolean).join(". ");
}

function expandDistanceUnitsForSpeech(text) {
  return String(text || "")
    .replace(/\b(\d+(?:\.\d+)?)\s*km\b/gi, (_, value) => `${value} ${Number(value) === 1 ? "kilometre" : "kilometres"}`)
    .replace(/\b(\d+(?:\.\d+)?)\s*m\b/gi, (_, value) => `${value} ${Number(value) === 1 ? "metre" : "metres"}`);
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

function announceNavigation(message, spokenMessage = null) {
  const liveRegion = $("#navigation-announcement");
  liveRegion.textContent = "";
  requestAnimationFrame(() => { liveRegion.textContent = message; });
  speak(spokenMessage || translateUiText(message, state.speechLang));
}

function clearNavigationSession({ clearPaused = true } = {}) {
  clearRecovery();
  state.navigationLocation = null;
  state.navigationStatus = "idle";
  state.navStep = 0;
  state.navigationSteps = [];
  if (clearPaused) localStorage.removeItem(PAUSED_NAVIGATION_KEY);
}

function clearRecovery() {
  state.recoveryOpen = false;
  state.navigationMapFocus = false;
  $("#recovery-status").textContent = "";
  $("#recovery-panel").hidden = true;
  $("#nav-map-actions").hidden = true;
  $(".nav-screen").classList.remove("map-focus");
}

function repeatCurrentInstruction() {
  const step = state.navigationSteps[state.navStep];
  if (!step) return;
  $("#nav-audio-status").textContent = flowText("repeating");
  const spokenInstruction = navigationSpeechText(step);
  if (!spokenInstruction) {
    $("#nav-audio-status").textContent = flowText("audioUnavailable");
    speak("Turn-by-turn audio isn't available in the spoken language you selected.");
    return;
  }
  speak(spokenInstruction, {
    onError: () => { $("#nav-audio-status").textContent = flowText("audioUnavailable"); },
    onEnd: () => { $("#nav-audio-status").textContent = flowText("repeated"); }
  });
}

function openRecovery() {
  if (state.navigationStatus !== "active") return;
  state.recoveryOpen = true;
  $("#recovery-panel").hidden = false;
  $("#recovery-previous").disabled = state.navStep === 0;
  $("#recovery-status").textContent = "";
  $("#recovery-panel").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function renderNavigation() {
  const active = state.navigationStatus === "active" && state.navigationSteps[state.navStep];
  if (state.navigationStatus === "active" && !active) clearNavigationSession();
  $("#active-navigation").hidden = !active;
  $("#navigation-arrival").hidden = state.navigationStatus !== "arrived";
  $("#navigation-empty").hidden = active || state.navigationStatus === "arrived";
  $("#nav-map").hidden = !active;
  $("#resume-navigation").hidden = !readPausedNavigation();
  $("#recovery-panel").hidden = !active || !state.recoveryOpen;
  $("#nav-map-actions").hidden = !active || !state.navigationMapFocus;
  $(".nav-screen").classList.toggle("map-focus", Boolean(active && state.navigationMapFocus));
  updateTravelModeControl();
  if (active) updateNavigation();
}

function completeNavigation() {
  const destination = endpointLabel(state.routeDestination, "destination");
  clearNavigationSession();
  state.navigationStatus = "arrived";
  $("#arrival-detail").textContent = flowText("arrivalDetail", { destination });
  renderNavigation();
  const message = flowText("arrival", { destination });
  toast(message);
  announceNavigation(message, flowText("arrival", { destination }, state.speechLang));
}

function getClaims() {
  return JSON.parse(localStorage.getItem("kidhr-claims") || "[]");
}

function getReviews() {
  return JSON.parse(localStorage.getItem("kidhr-reviews") || "{}");
}

const reviewStatusLabels = { unverified: "Unverified", incorrect: "Incorrect", maybe: "Maybe", verified: "Verified" };
const reviewVoteLabels = { incorrect: "Incorrect", maybe: "Maybe", verified: "Verified" };

function normalizeReviewVote(vote) {
  return ({ no: "incorrect", unknown: "maybe", yes: "verified" })[vote] || vote;
}

function getClaimReviewSummary(review) {
  const counts = { incorrect: 0, maybe: 0, verified: 0 };
  const vote = normalizeReviewVote(review?.vote);
  if (Object.prototype.hasOwnProperty.call(counts, vote)) counts[vote] += 1;
  const highestCount = Math.max(...Object.values(counts));
  const leaders = Object.entries(counts).filter(([, count]) => count === highestCount).map(([category]) => category);
  return { counts, status: highestCount === 0 || leaders.length !== 1 ? "unverified" : leaders[0] };
}

function deleteClaim(claimId) {
  const claims = getClaims().filter(claim => claim.id !== claimId);
  const reviews = getReviews();
  if (claims.length) localStorage.setItem("kidhr-claims", JSON.stringify(claims));
  else localStorage.removeItem("kidhr-claims");
  delete reviews[claimId];
  if (Object.keys(reviews).length) localStorage.setItem("kidhr-reviews", JSON.stringify(reviews));
  else localStorage.removeItem("kidhr-reviews");
  renderClaims();
  const message = translateUiText("Route submission and prototype review deleted from this browser.");
  toast(message);
  speak(message);
}

function renderClaims() {
  const claims = getClaims();
  const reviews = getReviews();
  const list = $("#claims-list");
  const pendingReviews = new Map($$("[data-claim-card]", list).map(card => [
    card.dataset.claimId,
    { used: card.querySelector("[data-used-route]").checked, note: card.querySelector("[data-review-note]").value }
  ]));
  $("#claim-count").textContent = translateUiText(claims.length ? `${claims.length} route submission${claims.length === 1 ? "" : "s"}` : "No route submissions yet");
  if (!claims.length) {
    list.innerHTML = `<article class="card empty-claims"><h2>${escapeHtml(translateUiText("No routes have been submitted yet"))}</h2><p>${escapeHtml(translateUiText("Submit a route in Teach a route and it will appear here for the prototype review."))}</p><button class="btn primary" type="button" data-view="contribute">${escapeHtml(translateUiText("Teach a route"))}</button></article>`;
    return;
  }

  list.innerHTML = claims.map(claim => {
    const review = reviews[claim.id];
    const summary = getClaimReviewSummary(review);
    const reviewStatus = review
      ? `${translateUiText("Prototype review saved in this browser:")} ${translateUiText(reviewVoteLabels[normalizeReviewVote(review.vote)] || "Unverified")}.`
      : translateUiText("No prototype review saved yet.");
    const authorLabel = claim.author === state.deviceUser ? "Submitted in this browser" : "Saved on this device";
    const disabled = review ? "disabled" : "";
    const reviewCounts = Object.entries(summary.counts).map(([category, count]) => `<span class="review-count">${escapeHtml(translateUiText(reviewStatusLabels[category]))}<strong>${count}</strong></span>`).join("");
    return `<article class="card claim-card" data-claim-card data-claim-id="${escapeHtml(claim.id)}">
      <div class="claim-top"><span class="status claim-status ${summary.status}">${escapeHtml(translateUiText(reviewStatusLabels[summary.status]))}</span><div class="claim-top-actions"><span class="review-counts" aria-label="${escapeHtml(translateUiText("Prototype review counts"))}">${reviewCounts}</span><button type="button" class="delete-claim" data-delete-claim="${escapeHtml(claim.id)}" aria-label="${escapeHtml(translateUiText("Delete this route submission"))}" title="${escapeHtml(translateUiText("Delete this route submission"))}">×</button></div></div>
      <p class="claim-author">${escapeHtml(translateUiText(authorLabel))}</p>
      <h2>${escapeHtml(formatRouteTitle(claim.origin, claim.destination))}</h2>
      <p class="claim-steps" data-user-content="true">${escapeHtml(claim.steps)}</p>
      <div class="evidence"><span>⌖ ${escapeHtml(translateUiText("Public landmarks"))}</span><span>◌ ${escapeHtml(formatRouteMode(claim.travelMode || "pedestrian"))}</span></div>
      <p class="prototype-review-status" data-review-status role="status" aria-live="polite">${escapeHtml(reviewStatus)}</p>
      <label class="check-row"><input type="checkbox" data-used-route ${review?.used ? "checked" : ""} ${disabled}><span><strong>${escapeHtml(translateUiText("I have used this route"))}</strong><small>${escapeHtml(translateUiText("This records a prototype review in this browser only."))}</small></span></label>
      <label class="claim-note-label">${escapeHtml(translateUiText("Optional local note"))}<textarea data-review-note rows="3" placeholder="${escapeHtml(translateUiText("Add a review note"))}" ${disabled}>${escapeHtml(review?.note || "")}</textarea></label>
      <div class="vote-row"><button data-vote="incorrect" data-claim-id="${escapeHtml(claim.id)}" class="btn danger" ${disabled}>${escapeHtml(translateUiText("Incorrect"))}</button><button data-vote="maybe" data-claim-id="${escapeHtml(claim.id)}" class="btn secondary" ${disabled}>${escapeHtml(translateUiText("Maybe"))}</button><button data-vote="verified" data-claim-id="${escapeHtml(claim.id)}" class="btn primary" ${disabled}>${escapeHtml(translateUiText("Verify"))}</button></div>
    </article>`;
  }).join("");
  $$("[data-claim-card]", list).forEach(card => {
    const claimId = card.dataset.claimId;
    const pending = pendingReviews.get(claimId);
    if (!pending || reviews[claimId]) return;
    card.querySelector("[data-used-route]").checked = pending.used;
    card.querySelector("[data-review-note]").value = pending.note;
  });
}

function reviewClaim(claimId, vote, button) {
  const card = button.closest("[data-claim-card]");
  if (!card || !["incorrect", "maybe", "verified"].includes(vote) || !getClaims().some(claim => claim.id === claimId)) return;
  const reviews = getReviews();
  if (reviews[claimId]) return;
  reviews[claimId] = { vote, used: card.querySelector("[data-used-route]").checked, note: card.querySelector("[data-review-note]").value, savedAt: new Date().toISOString() };
  localStorage.setItem("kidhr-reviews", JSON.stringify(reviews));
  renderClaims();
  toast(translateUiText(copy.en.review, state.textLang));
  speak(copy[state.speechLang].review);
}

function bindEvents() {
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-location-recovery-action]");
    if (button) handleLocationRecoveryAction(button);
  });
  $$('[data-view]').forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  $$('[data-view-link]').forEach(link => link.addEventListener("click", event => { event.preventDefault(); showView(link.dataset.viewLink); }));
  $("#places-search").addEventListener("input", renderPlaceCatalog);
  $("#places-list").addEventListener("click", event => {
    const button = event.target.closest("[data-catalog-action]");
    if (!button) return;
    const place = places[Number(button.dataset.placeIndex)];
    if (!place) return;
    if (button.dataset.catalogAction === "start") {
      state.catalogStartPlace = place;
      renderPlaceCatalog();
      toast(`Start selected: ${place.name}. Choose a destination.`);
      return;
    }
    useCatalogPlace(place);
  });
  $("#clear-catalog-start").addEventListener("click", () => {
    state.catalogStartPlace = null;
    renderPlaceCatalog();
  });
  $("#find-form").addEventListener("submit", event => {
    event.preventDefault();
    const input = $("#find-input");
    const value = input.value.trim();
    setFieldError(input, $("#find-error"), value ? "" : flowText("findRequired"));
    if (!value) {
      input.focus();
      return;
    }
    parseRequest(value);
  });
  $("#travel-mode-select").addEventListener("change", event => {
    const mode = event.target.value;
    if (state.routePreviewConfirmed || state.navigationStatus === "active") {
      event.target.value = state.travelMode;
      return;
    }
    state.travelMode = Object.hasOwn(travelModes, mode) ? mode : "";
    if (state.travelMode) localStorage.setItem("kidhr-travel-mode", state.travelMode);
    else localStorage.removeItem("kidhr-travel-mode");
    setFieldError(event.target, $("#travel-mode-error"));
    refreshReadback();
  });
  $("#find-input").addEventListener("input", event => {
    if (event.target.value.trim()) {
      setFieldError(event.target, $("#find-error"));
      $("#walkthrough-completion").hidden = true;
    }
  });
  $("#home-mic").addEventListener("click", () => { $("#walkthrough-completion").hidden = true; });
  $("#transcript").addEventListener("input", event => {
    if (event.target.value.trim()) setFieldError(event.target, $("#transcript-error"));
  });
  $("#prompt-grid").addEventListener("click", event => { const button = event.target.closest("button"); if (!button) return; $("#find-input").value = button.textContent.replaceAll("“", "").replaceAll("”", ""); parseRequest($("#find-input").value); });
  $("#nearby-list").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const place = places[Number(button.dataset.placeIndex)];
    if (!place) return;
    const request = `My location to ${place.name}`;
    $("#find-input").value = request;
    parseRequest(request, { destinationPlaceOverride: place });
  });
  $$('[data-alt]').forEach(button => button.addEventListener("click", () => { $("#transcript").value = button.dataset.alt; parseRequest(button.dataset.alt); }));
  $$('[data-edit-detail]').forEach(button => button.addEventListener("click", () => {
    const side = button.dataset.editDetail;
    state.editingEndpoint = side;
    const labels = state.textLang === "hi"
      ? { origin: "शुरुआती जगह बदलें", destination: "मंज़िल बदलें", save: "जगह अपडेट करें", cancel: "रद्द करें" }
      : state.textLang === "pa"
        ? { origin: "ਸ਼ੁਰੂਆਤੀ ਥਾਂ ਬਦਲੋ", destination: "ਮੰਜ਼ਿਲ ਬਦਲੋ", save: "ਥਾਂ ਅੱਪਡੇਟ ਕਰੋ", cancel: "ਰੱਦ ਕਰੋ" }
        : { origin: "Change starting point", destination: "Change destination", save: "Update place", cancel: "Cancel" };
    $("#endpoint-editor-label").textContent = labels[side];
    $("#save-endpoint-edit").textContent = labels.save;
    $("#cancel-endpoint-edit").textContent = labels.cancel;
    const range = side === "origin" ? state.originRange : state.destinationRange;
    $("#endpoint-editor-input").value = range ? state.requestText.slice(range[0], range[1]) : "";
    $("#endpoint-editor").hidden = false;
    $("#endpoint-editor-input").placeholder = state.textLang === "hi" ? "जगह का नाम लिखें" : state.textLang === "pa" ? "ਥਾਂ ਦਾ ਨਾਮ ਲਿਖੋ" : "Type a place or landmark";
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
      toast(state.textLang === "hi" ? "जगह का नाम लिखें।" : state.textLang === "pa" ? "ਥਾਂ ਦਾ ਨਾਮ ਲਿਖੋ।" : "Enter a place name first.");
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
        setFieldError($("#transcript"), $("#transcript-error"), flowText("transcriptRequired"));
        $("#transcript").focus();
        return;
      }
      $("#find-input").value = editedRequest;
      parseRequest(editedRequest);
      toast("Request updated. Review the corrected places, then confirm again.");
      return;
    }
    if (state.requestMode === "unknown") {
      openTeachRoute();
      const message = flowText("teachLocalRoute");
      toast(message); speak(message); return;
    }
    if (state.requestMode === "unavailable") {
      const message = "Add both a start and destination, then try again.";
      $("#route-empty-description").textContent = "Both endpoint locations are required. Return to Find and enter a start and destination.";
      toast(message); speak(message); showView("route"); return;
    }
    if (!travelModes[state.travelMode]) {
      setFieldError($("#travel-mode-select"), $("#travel-mode-error"), flowText("travelModeRequired"));
      $("#travel-mode-select").focus();
      return;
    }
    setFieldError($("#travel-mode-select"), $("#travel-mode-error"));
    state.routePreviewConfirmed = true;
    updateTravelModeControl();
    showView("route");
    $("#place-choices").replaceChildren();
    $("#route-summary-cues").textContent = "—";
    $("#preview-steps-disclosure").hidden = true;
    if (state.requestMode === "lookup" || state.requestMode === "current") {
      setRouteActions({ reason: "Searching for map locations before route actions are available." });
      $("#route-distance").textContent = "—";
      $("#route-time").textContent = "—";
      $("#route-title").textContent = flowText("findingRoute");
      $("#route-description").textContent = flowText("findingDetail");
      $("#route-key-start").textContent = state.requestMode === "current" ? flowText("currentLocationLabel") : endpointLabel(state.routeOrigin, "origin");
      $("#route-key-end").textContent = endpointLabel(state.routeDestination, "destination");
      resolveAndRoute();
      const message = flowText("searchingMap");
      toast(message); speak(message); return;
    }
    if (state.routeAvailable) {
      loadMappedRoute();
      toast(translateUiText(copy.en.found, state.textLang));
      speak(copy[state.speechLang].found);
    } else {
      $("#route-title").textContent = formatRouteTitle(state.routeOrigin?.name || translateUiText("Starting point"), state.routeDestination?.name || translateUiText("Unmatched place"));
      $("#route-description").textContent = translateUiText("Enter a starting point and destination to find a route in your selected travel mode.");
      $("#route-key-start").textContent = state.routeOrigin?.name || translateUiText("Starting point not identified");
      $("#route-key-end").textContent = state.routeDestination?.name || translateUiText("Destination not identified");
      $("#route-badge").textContent = translateUiText("Route unavailable");
      $("#route-badge").className = "state-pill";
      $("#route-status").textContent = translateUiText("Both endpoint locations are required. Return to Find and enter a start and destination.");
      $("#route-distance").textContent = "—";
      $("#route-time").textContent = "—";
      $("#preview-steps-disclosure").hidden = true;
      setRouteActions({ reason: "Both mapped endpoints are required before route actions are available." });
      Object.values(state.maps).forEach(syncRouteMap);
      const message = "This prototype has no checked route for that request. No route has been drawn.";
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
    $("#route-title").textContent = formatRouteTitle(endpointLabel(state.routeOrigin, "origin"), endpointLabel(state.routeDestination, "destination"));
    renderPlaceChoices();
    Object.values(state.maps).forEach(syncRouteMap);
    if (state.routeOrigin && state.routeDestination && state.originCandidates.length === 1 && state.destinationCandidates.length === 1 && !state.originNeedsConfirmation && !state.destinationNeedsConfirmation) {
      if (state.routeOrigin.lat === state.routeDestination.lat && state.routeOrigin.lng === state.routeDestination.lng) {
        $("#route-status").textContent = translateUiText("The start and destination are the same place. Choose a different endpoint.");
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
    repeatCurrentInstruction();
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
  $("#wrong-way").addEventListener("click", openRecovery);
  $("#recovery-repeat").addEventListener("click", () => { clearRecovery(); repeatCurrentInstruction(); });
  $("#recovery-previous").addEventListener("click", () => {
    if (state.navStep === 0) return;
    state.navStep -= 1;
    clearRecovery();
    updateNavigation();
  });
  $("#recovery-map").addEventListener("click", () => {
    state.recoveryOpen = false;
    state.navigationMapFocus = true;
    renderNavigation();
    setTimeout(() => { state.maps["nav-map"]?.invalidateSize(); if (state.maps["nav-map"]) syncRouteMap(state.maps["nav-map"]); }, 40);
  });
  $("#recovery-preview").addEventListener("click", () => { clearRecovery(); showView("route"); });
  $("#recovery-continue").addEventListener("click", clearRecovery);
  $("#nav-map-continue").addEventListener("click", () => { clearRecovery(); renderNavigation(); });
  $("#recovery-location").addEventListener("click", () => {
    const status = $("#recovery-status");
    if (!navigator.geolocation) {
      status.textContent = "Location is unavailable in this browser. The other recovery options still work.";
      return;
    }
    status.textContent = "Requesting your location for a one-time map check…";
    navigator.geolocation.getCurrentPosition(position => {
      state.navigationLocation = { lat: position.coords.latitude, lng: position.coords.longitude };
      clearRecovery();
      if (state.maps["nav-map"]) syncRouteMap(state.maps["nav-map"]);
      toast("Your one-time location is shown with the returned route. It is not used to reroute or track you.");
    }, error => {
      status.textContent = error.code === 1
        ? "Location permission was denied. The other recovery options still work."
        : "Location is unavailable right now. The other recovery options still work.";
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
  $("#recovery-report").addEventListener("click", () => {
    clearRecovery();
    const message = "A reporting backend is not available in this prototype, so no report or new route was created.";
    toast(message);
    speak(message);
  });
  $("#pause-nav").addEventListener("click", () => {
    if (state.navigationStatus !== "active") return;
    localStorage.setItem(PAUSED_NAVIGATION_KEY, JSON.stringify({
      steps: state.navigationSteps,
      step: state.navStep,
      language: state.routeInstructionLanguage,
      travelMode: state.travelMode,
      origin: state.routeOrigin,
      destination: state.routeDestination,
      geometry: state.routeGeometry
    }));
    clearNavigationSession({ clearPaused: false });
    renderNavigation();
    const message = flowText("paused");
    toast(message);
    announceNavigation(message, flowText("paused", {}, state.speechLang));
  });
  $("#stop-nav").addEventListener("click", () => {
    clearNavigationSession();
    renderNavigation();
    const message = flowText("stopped");
    toast(message);
    announceNavigation(message, flowText("stopped", {}, state.speechLang));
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
    state.travelMode = travelModes[paused.travelMode] ? paused.travelMode : state.travelMode;
    if (state.travelMode) localStorage.setItem("kidhr-travel-mode", state.travelMode);
    state.routeOrigin = paused.origin || null;
    state.routeDestination = paused.destination || null;
    state.routeGeometry = Array.isArray(paused.geometry) ? paused.geometry : null;
    state.routeAvailable = Boolean(state.routeOrigin && state.routeDestination);
    state.routePreviewConfirmed = true;
    state.navigationStatus = "active";
    updateTravelModeControl();
    renderNavigation();
  });
  $("#arrival-done").addEventListener("click", () => {
    clearNavigationSession();
    renderNavigation();
  });
  $("#share-route").addEventListener("click", async () => {
    if (!state.routeGeometry || !state.routeOrigin || !state.routeDestination) return;
    const text = `kidhr route: ${state.routeOrigin.name} to ${state.routeDestination.name} · ${localizedTravelModeText(state.travelMode, "routeName").toLowerCase()} route`;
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
  $("#memory-search").addEventListener("input", event => { const phrase = event.target.value.trim(); const query = phrase.toLowerCase(); renderMemory(memory.filter(item => `${item.was} ${item.now} ${item.note}`.toLowerCase().includes(query)), phrase); });
  $("#memory-grid").addEventListener("click", event => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    if (button.dataset.unknownPhrase) $("#contrib-destination").value = button.dataset.unknownPhrase;
    showView(button.dataset.view);
  });
  $("#speech-language-select").addEventListener("change", event => { state.speechLang = event.target.value; updateSpeechLanguage(); });
  $("#welcome-speech-language").addEventListener("change", event => { state.speechLang = event.target.value; updateSpeechLanguage(false); });
  $("#text-language-select").addEventListener("change", event => { state.textLang = event.target.value; updateTextLanguage(); });
  $("#welcome-text-language").addEventListener("change", event => { state.textLang = event.target.value; updateTextLanguage(false); });
  $("#more-examples").addEventListener("click", event => {
    const expanded = event.currentTarget.getAttribute("aria-expanded") === "true";
    $$(".extra-example").forEach(item => { item.hidden = expanded; });
    event.currentTarget.setAttribute("aria-expanded", String(!expanded));
    event.currentTarget.textContent = expanded ? "More examples" : "Fewer examples";
  });
  $("#contribute-form").addEventListener("submit", event => {
    event.preventDefault();
    const fields = [
      [$("#contrib-origin"), $("#contrib-origin-error"), "Enter the starting landmark."],
      [$("#contrib-destination"), $("#contrib-destination-error"), "Enter the destination."],
      [$("#contrib-mode"), $("#contrib-mode-error"), "Choose a travel mode."],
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
    const claim = { id: crypto.randomUUID(), author: state.deviceUser, origin: $("#contrib-origin").value.trim(), destination: $("#contrib-destination").value.trim(), travelMode: $("#contrib-mode").value, steps: $("#contrib-steps").value.trim() };
    const claims = JSON.parse(localStorage.getItem("kidhr-claims") || "[]");
    claims.unshift(claim);
    localStorage.setItem("kidhr-claims", JSON.stringify(claims));
    renderClaims();
    event.target.reset();
    toast(translateUiText(copy.en.saved, state.textLang));
    speak(copy[state.speechLang].saved);
    setTimeout(() => showView("verify"), 500);
  });
  $("#contribute-form").addEventListener("input", event => {
    const error = document.getElementById(`${event.target.id}-error`);
    if (error && (event.target.type === "checkbox" ? event.target.checked : event.target.value.trim())) setFieldError(event.target, error);
  });
  $("#contrib-mode").addEventListener("change", event => {
    setFieldError(event.target, $("#contrib-mode-error"));
  });
  $("#contribute-form").addEventListener("reset", () => {
    ["contrib-origin", "contrib-destination", "contrib-mode", "contrib-steps", "public-place"].forEach(id => setFieldError(document.getElementById(id), document.getElementById(`${id}-error`)));
  });
  $("#claims-list").addEventListener("click", event => {
    const deleteButton = event.target.closest("[data-delete-claim]");
    if (deleteButton) {
      deleteClaim(deleteButton.dataset.deleteClaim);
      return;
    }
    const button = event.target.closest("[data-vote]");
    if (button) reviewClaim(button.dataset.claimId, button.dataset.vote, button);
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) showView(viewButton.dataset.view);
  });
  $("#welcome-back-button").addEventListener("click", () => setWelcomeStage("language"));
  $("#welcome-plan-button").addEventListener("click", () => {
    finishFirstRun();
    prepareVoiceHandoff();
  });
  $("#welcome-tour-button").addEventListener("click", () => {
    finishFirstRun();
    startGuidedWalkthrough();
  });
  $("#welcome-read-button").addEventListener("click", () => {
    finishFirstRun();
    openProductTour($("#find-input"));
  });
  $("#open-guide").addEventListener("click", event => openProductTour(event.currentTarget));
  $("#guide-close").addEventListener("click", () => closeProductTour());
  $("#guide-sample").addEventListener("click", startGuideExample);
  $("#guide-plan").addEventListener("click", () => {
    closeProductTour({ restoreFocus: false });
    prepareVoiceHandoff();
  });
  $("#walkthrough-exit").addEventListener("click", () => endGuidedWalkthrough());
  $("#walkthrough-finish").addEventListener("click", () => endGuidedWalkthrough({ restoreFocus: false, completed: true }));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("#product-tour").hidden) closeProductTour();
    else if (event.key === "Escape" && state.walkthroughActive) endGuidedWalkthrough();
  });
  $("#begin-btn").addEventListener("click", () => {
    state.speechLang = $("#welcome-speech-language").value;
    state.textLang = $("#welcome-text-language").value;
    updateSpeechLanguage(false);
    updateTextLanguage(false);
    setWelcomeStage("choice");
  });
  $("#install-btn").addEventListener("click", async () => {
    if (!state.deferredInstall) return;
    state.deferredInstall.prompt();
    await state.deferredInstall.userChoice;
    state.deferredInstall = null;
    $("#install-btn").hidden = true;
  });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    state.deferredInstall = event;
    $("#install-btn").hidden = false;
  });
  window.addEventListener("appinstalled", () => { state.deferredInstall = null; $("#install-btn").hidden = true; });
}

function init() {
  renderStaticData();
  bindEvents();
  document.addEventListener("pointerdown", unlockSpeechPlayback, { capture: true, passive: true });
  document.addEventListener("keydown", unlockSpeechPlayback, { capture: true });
  $("#speech-unavailable-dismiss").addEventListener("click", hideSpeechUnavailable);
  bindTapToTalk("home-mic", "find-input", "home-voice-status");
  bindTapToTalk("voice-mic", "transcript", "transcript-voice-status");
  bindHoldToTalk("contribute-mic", "contrib-steps");
  $("#speech-language-select").value = state.speechLang;
  $("#welcome-speech-language").value = state.speechLang;
  $("#text-language-select").value = state.textLang;
  $("#welcome-text-language").value = state.textLang;
  document.documentElement.lang = state.textLang;
  localizeAppText();
  watchLocalizedContent();
  updateNavigationControls();
  updateOnboardingCopy();
  parseRequest($("#transcript").value, { announce: false, navigate: false });
  if (!localStorage.getItem("kidhr-welcomed")) {
    state.welcomeStage = "language";
    $("#welcome-language-step").hidden = false;
    $("#welcome-choice-step").hidden = true;
    $("#welcome").hidden = false;
    $(".app-shell").inert = true;
    $(".app-shell").hidden = true;
    requestAnimationFrame(() => $(".modal-card").focus());
  }
  renderClaims();
  const requestedView = location.hash.slice(1) || "home";
  const initialView = requestedView === "voice" ? "home" : requestedView;
  showView(initialView, requestedView !== initialView);
  localizeAppText();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/service-worker.js");
}

document.addEventListener("DOMContentLoaded", init);
