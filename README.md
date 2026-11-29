![Title](src/assets/logo.jpg)

kidhr is a voice-first, landmark-based navigation app for people who describe places through local names, remembered landmarks, and spoken directions. It supports walking, bicycle, motorcycle, scooter, car/auto-rickshaw, and road-bus routes. The first pilot focuses on Amritsar, Punjab.

Someone can ask for a place naturally, such as `Railway station ton Darbar Sahib`. kidhr preserves the spoken wording, resolves known local aliases, confirms what it understood, lets the traveler choose a travel mode, and presents a route when mapped data is available for that mode.

This repository contains the first interactive PWA prototype. It demonstrates the main product experience across phones, tablets, and desktops. It is suitable for product demos, user-flow testing, and continued development. The shared production backend is intentionally documented as future work rather than presented as complete.

## Project status

| Area | Status |
| --- | --- |
| Amritsar product experience | Interactive prototype |
| Responsive layouts | Implemented for phone, tablet, and desktop |
| Voice input | Browser speech recognition |
| Spoken replies | Microsoft Edge Neural TTS through `/api/speech` for English and Hindi; browser/device speech synthesis for Punjabi when a matching voice is available |
| Optional first-run guide and sample request | Implemented |
| Live route geometry | Loaded from a public OSM-based router for the selected mode when available |
| Route contributions and reviews | Browser-local prototype with simulated reviewer access |
| Shared community database | Planned |
| Authentication and production trust rules | Planned |
| Production field validation | Required before public navigation use |

## Contents

- [Why kidhr exists](#why-kidhr-exists)
- [How the experience works](#how-the-experience-works)
- [First-run guide and sample request](#first-run-guide-and-sample-request)
- [What the first build includes](#what-the-first-build-includes)
- [Technology and architecture](#technology-and-architecture)
- [Project structure](#project-structure)
- [Run locally](#run-locally)
- [Verify changes](#verify-changes)
- [Data, voice, maps, and privacy](#how-the-prototype-stores-data)
- [Deploy to Vercel](#deploy-to-vercel)
- [Current limitations](#current-limitations)
- [Roadmap](#roadmap)
- [Contributing with teammates](#contributing-with-teammates)
- [Troubleshooting](#troubleshooting)

## Why kidhr exists

Many places in India are easier to describe than to address. A local person might say, “Hall Gate ke andar,” “purane cinema de pichhe,” or “paani di tanki kol.” These directions carry useful geographic knowledge, but much of that knowledge is absent from formal address fields.

This creates a last-mile problem for delivery workers, auto and e-rickshaw drivers, pilgrims, tourists, first-time visitors, and anyone trying to reach a home or small business in an unfamiliar area. People often solve it through repeated calls, approximate pins, or asking several strangers along the way.

kidhr explores a different interaction model. The person describes the destination naturally. The system identifies landmarks and aliases, confirms uncertain details, lets the traveler select how they are moving, uses matching mapped route data where available, and keeps community knowledge clearly separated by trust status.

The initial Amritsar pilot keeps the problem concrete. It focuses on multilingual landmark navigation around familiar public places while leaving room for wider city and rural expansion later.

## How the experience works

Route requests start from **Find a place**. Voice & transcript remains the review step after a request is entered or spoken there; it is not a standalone navigation destination. Opening the app with a direct `#voice` link returns to Find a place.

```mermaid
flowchart LR
    A[Speak or type naturally] --> B[Review editable transcript]
    B --> C{Place understood?}
    C -->|Yes| D[Confirm landmarks and aliases]
    C -->|Unclear| E[Ask only for the missing detail]
    C -->|Unknown| F[Keep the request and offer contribution]
    D --> G{Mapped route for selected mode available?}
    G -->|Yes| H[Preview geometry and landmark cues]
    G -->|No| I[Explain the gap and keep safe alternatives visible]
    H --> J[Give one spoken step at a time]
    F --> K[Save an unverified local claim]
    K --> L[Independent community review]
```

The route preview and navigation flow only draw geometry returned by the routing service for the selected mode. When routing is unavailable, the app keeps the written cues and reports the limitation instead of drawing a guessed line. Bus mode requests road directions, not timetable-based transit.

Route Preview labels its duration as an estimate from the selected routing profile; it is not a locally verified arrival time.

## First-run guide and sample request

On first use, choose a spoken language and an app-text language independently, then choose how to learn:

- **Walk me through an example** starts a hands-on, voice-first walkthrough. A small progress coach stays visible as you speak, review the transcript and places, choose a travel mode, and inspect the route preview. Exit at any time or finish from the route preview.
- **Read quick instructions** opens a self-paced guide. Its closing actions let you try the voice example or plan a route on your own.
- **Plan a route instead** skips onboarding and opens Home directly.

The self-paced instructions are available later from **How to use kidhr** on Home.

There are two ways to request a route by voice or text:

- **Name one destination**, such as `Darbar Sahib`. Kidhr can also find it inside a longer sentence with local turns and landmarks. When the full request contains one distinct catalogue place, Kidhr treats it as the destination and uses your current location as the start. Review the interpretation, choose how you are travelling, and confirm. Kidhr asks for location access only after confirmation. If access is denied or unavailable, your destination stays in the request and you can enter a starting landmark instead.
- **Name both places**, such as `Railway Station to Darbar Sahib` or `from Railway Station to Darbar Sahib`. Kidhr reads the start and destination from the request. You can also describe the trip in a longer sentence with local turns and landmarks: Kidhr scans the whole sentence for curated place names and aliases, then uses the first and last matches as the route endpoints. Review both, choose how you are travelling, and confirm. Any place not already matched is searched after confirmation.

The guided and self-paced paths can use this two-place example request:

```text
Railway station to Darbar Sahib
```

1. Home leaves the request field blank, shows an example for either form, and focuses the microphone. Tap it and say `Darbar Sahib` to use your current location as the start, or say `Railway station to Darbar Sahib` to name both places. You can also type either form. If you read the instructions first, choose **Try the voice example** to reach Home without guided prompts.
2. Review the editable transcript and how kidhr interpreted the request. For one place, it is the destination; for two, check the starting place and destination.
3. Notice that `Darbar Sahib` resolves to the mapped Harmandir Sahib place.
4. Choose a travel mode and confirm the request to open Route Preview.
5. Wait for matching route geometry or read the visible fallback status.
6. Open Step-by-step route mode and use Repeat, Next/Mark route finished, Galat raasta, Pause, and Stop.
7. Open Teach to save a local route claim.
8. Open Verify to review the route in the local prototype reviewer flow.
9. Search Landmark Memory for `Golden Temple`, `Town Hall`, or `Gandhi Gate`.

Speaking either request opens transcript review only after voice recognition, keeping voice as the first interaction. Example prompts appear beside the transcript microphone; Teach a route has no sample route. Both request forms use the same mode selection and live routing flow as any other trip; the sample has no saved route geometry or special instructions.

## Product principles represented in the prototype

- **Local language is geographic data.** Aliases and colloquial phrases are preserved instead of immediately replaced.
- **Confirmation comes before navigation.** People can edit what the system heard before a route is shown.
- **Ambiguity should stay visible.** Unknown requests remain available for correction or contribution.
- **Mapped geometry earns the route line.** A failed router produces a clear fallback rather than a fabricated path.
- **Community knowledge starts unverified.** A contribution is a claim until independent evidence supports it.
- **Voice always has a visible companion.** Important speech appears as editable or readable interface text.
- **Every state offers a next action.** Typing, retrying, returning, contributing, or choosing a known route remains possible.

## What the first build includes

- First-use language selection for Punjabi, Hindi, and English
- Support for mixed-language and colloquial requests
- Independent spoken-language and app-text selectors for English, Hindi, and Punjabi; Hindi and Punjabi app text use native scripts
- Press-and-hold voice input using the browser Web Speech API
- Editable transcripts and alternative recognized phrases
- Spoken and visible feedback for voice actions
- Alias resolution for names such as `Darbar Sahib` and `Golden Temple`
- An optional first-run guide with a sample request shortcut
- Searchable curated directory of prominent Amritsar places, from major landmarks and campuses to parks and Attari, with one-place/from-to route actions
- Mode-specific routing for walking, bicycle, motorcycle, scooter, car/auto-rickshaw, and bus road routes
- Step-by-step landmark navigation with repeat, next/finish, pause, stop, and wrong-route controls
- Route sharing through the Web Share API or WhatsApp
- Browser-persisted route contributions, all listed together in Verify
- Simulated prototype reviewer access, including reviews of routes submitted in the same browser
- Incorrect, Maybe, and Verify choices with per-route local counts; the leading choice sets the prototype status, while ties remain Unverified
- Delete controls remove a route contribution and its local review
- No local review creates Community Verified status
- Searchable Landmark Memory cards
- Offline caching for the application shell
- Responsive mobile, tablet, and expanded desktop layouts
- Static Vercel deployment configuration

All eight product areas are visibly reachable through the interface.

1. Home and Find
2. Places in Amritsar
3. Voice and Transcript
4. Route Preview
5. Active Navigation
6. Contribute
7. Verify
8. Landmark Memory

## Technology and architecture

The prototype deliberately uses a small static architecture so teammates can run and deploy it without installing a framework toolchain.

| Area | Current implementation |
| --- | --- |
| Interface | HTML, CSS, and browser JavaScript |
| Mapping | Leaflet with OpenStreetMap tiles |
| Place search | Curated local seed set of 43 prominent destinations, with user-triggered Nominatim search across Amritsar and Attari for other names |
| Travel modes | Walk, bicycle, motorcycle, scooter/moped, car/auto-rickshaw, and bus road route |
| Routing | Public Valhalla OpenStreetMap service using the selected mode profile |
| Speech input | Browser Web Speech API, using the spoken-language locale |
| Spoken replies | Microsoft Edge Neural TTS through `/api/speech` for English and Hindi; Punjabi uses browser/device speech synthesis |
| Pilot persistence | Browser `localStorage` |
| Offline support | Service worker and web app manifest |
| Local container | Docker Compose with Nginx and a small Python speech service |
| Hosting | Vercel static app and Python speech function |

Leaflet and web fonts are loaded from public CDNs. Maps, live routing, fonts, and first-time asset loading therefore need an internet connection.

### Runtime architecture

```mermaid
flowchart TB
    UI[index.html and styles.css] --> APP[app.js state and interaction layer]
    APP --> ASR[Browser speech recognition]
    APP --> API[Same-origin /api/speech]
    API --> EDGE_TTS[Microsoft Edge Neural TTS · English and Hindi]
    APP -. Punjabi and online speech fallback .-> LOCAL_TTS[Browser/device speech synthesis]
    APP --> MAP[Leaflet map renderer]
    MAP --> TILES[OpenStreetMap tile service]
    APP --> GEOCODER[OpenStreetMap place search]
    APP --> ROUTER[Public Valhalla router using the selected travel profile]
    APP --> STORE[Browser localStorage]
    SW[service-worker.js] --> CACHE[Offline application-shell cache]
    CACHE --> UI
```

The browser owns interaction state and talks directly to public map and routing services. English and Hindi speech use a same-origin function for Microsoft Edge Neural TTS. Punjabi speech uses browser/device speech synthesis and does not call kidhr's online TTS endpoint. A matching Punjabi voice must be available through the device; if none is available, kidhr keeps a readable, dismissible notice on screen. Shared community records, strong identity, moderation, and trusted verification still require the planned backend.

The Edge Read Aloud endpoint is an unofficial web service, not a contracted API. It may change or rate-limit requests. If it is unavailable, kidhr tries a matching browser voice. Punjabi speech uses a matching voice provided by the browser or device.

## Project structure

```text
kidhr/
├── index.html              Main application markup and eight screens
├── styles.css              Responsive layout and visual system
├── app.js                  Application state, voice, maps, flows, and storage
├── locales.js              Hindi and Punjabi interface translations
├── landmark-memory.js      Maintainer-curated, source-linked place-name relationships
├── speech_service.py       No-key Edge TTS request handler
├── api/speech.py           Vercel speech function entry point
├── requirements.txt        Python speech dependency
├── service-worker.js       Application-shell caching
├── manifest.webmanifest    PWA metadata and installation settings
├── favicon.svg             Browser-tab icon
├── Dockerfile              Reproducible Nginx container image
├── Dockerfile.speech       Local speech service image
├── docker-compose.yml      One-command local container startup
├── nginx.conf              Static files and SPA fallback routing
├── .dockerignore           Files excluded from the image build context
├── vercel.json             Vercel framework and SPA routing configuration
├── package.json            Local commands, with no runtime dependencies
├── scripts/
│   └── check.mjs           Structural project check
└── README.md               Project and contributor guide
```

### Where teammates should make changes

| Change | Main file | Related checks |
| --- | --- | --- |
| Screen content or controls | `index.html` | Confirm all target IDs still exist |
| Colors, spacing, or breakpoints | `styles.css` | Test phone, tablet, and desktop widths |
| Voice, navigation, parsing, or storage | `app.js` | Run syntax check and complete the affected flow |
| Landmark or alias seed data | `app.js` | Verify names and coordinates against a reliable map source |
| Offline shell files | `service-worker.js` | Increment the cache name when necessary and retest updates |
| PWA name or install behavior | `manifest.webmanifest` | Test from an HTTPS deployment |
| Browser-tab icon | `favicon.svg` and `index.html` | Reload the app and confirm the tab icon |
| Vercel routing or headers | `vercel.json` | Validate JSON and create a preview deployment |
| Structural verification | `scripts/check.mjs` | Run `npm run check` |

The current JavaScript is intentionally contained in one file for a small prototype. As the backend and supported journeys grow, split data, speech, maps, storage, and screen controllers into focused modules rather than continuing to expand one global script.

## Requirements

- A modern browser, preferably current Chrome or Edge for the broadest speech-recognition support
- Node.js 18 or newer for the project check and optional static server
- Python 3.12 or Docker for the local Microsoft Edge speech endpoint
- An internet connection for map tiles, live routing, CDN assets, and online speech synthesis
- Microphone permission when testing voice input

No `npm install` is required because the project has no npm dependencies. The speech function uses the pinned `edge-tts` Python package.

## Run locally

### Recommended submission setup using Docker

Install Docker Desktop or Docker Engine with the Compose plugin. On Windows and macOS, start Docker Desktop and make sure its Linux container engine is running; on Linux, start Docker Engine. Confirm `docker info` shows server details, then run this command from the repository directory:

```bash
docker compose up --build
```

This single command rebuilds the app from the current checkout, pulls updated base images, and waits for the local speech server to be ready. Open `http://localhost:3000`. Docker Compose serves the app through Nginx and forwards speech requests to the Python speech service.

Check the running service with:

```bash
docker compose ps
```

Stop and remove the local container with:

```bash
docker compose down
```

No environment variables or API keys are required. English and Hindi speech use Microsoft's online Edge Neural TTS voices through kidhr's `/api/speech` endpoint. Punjabi speech uses browser/device speech synthesis and requires a matching Punjabi voice to be available on the device. Kidhr does not send Punjabi reply text to its online TTS endpoint.

### Run without Docker

From the repository directory, use either option below.

### Option 1 using `npx`

```bash
cd /path/to/kidhr
npx serve .
```

The first run may ask permission to download the `serve` utility. Open the local URL printed in the terminal. This static-only option does not include the Microsoft speech endpoint for English and Hindi. Punjabi uses browser/device speech synthesis, including in this static-only setup, when a matching voice is available.

### Option 2 using Python

```bash
cd /path/to/kidhr
python3 -m http.server 3000
```

Open `http://localhost:3000`.

Using a local server is important. Opening `index.html` directly through a `file://` URL can prevent microphone, service-worker, and routing behavior from working correctly.

Stop either local server with `Ctrl+C`.

## Verify changes

Run the project check before sharing a branch or deployment.

```bash
npm run check
```

The expected output includes:

```text
PASS: JavaScript syntax, place extraction, prototype review counts and statuses, deletion, and all eight reachable screens verified.
```

The command checks JavaScript syntax, representative place-extraction behavior, required screens and application files, and prototype review counts, statuses, and deletion. It does not replace browser testing.

### Manual test checklist

1. Choose each first-use language and confirm the setting persists.
2. Enter `Railway station ton Darbar Sahib` and confirm the transcript.
3. Edit part of the transcript and use an alternative recognized phrase.
4. Open the route preview and confirm the map or honest routing fallback appears.
5. Open Step-by-step route mode and test Repeat, Next/Mark route finished, Galat raasta, Pause/Resume, and Stop.
6. Hold a microphone control, speak, and release it to stop recording.
7. Deny microphone permission and confirm typed input remains available.
8. Submit multiple routes and confirm every submission appears in Verify.
9. Choose Incorrect, Maybe, and Verify on separate routes; check the counts and red, yellow, and green statuses. Unreviewed routes remain grey.
10. Refresh and confirm each saved choice and status remains visible.
11. Delete a route and confirm it and its local review disappear from this browser.
12. Confirm the Teach and Verify notices explain that reviews are local simulations and real community verification needs signed-in users and backend work.
13. Search Landmark Memory using `Darbar Sahib`, `Golden Temple`, and `Town Hall`.
14. Test widths around 390 px, 768 px, 1024 px, and 1440 px.
15. Test route sharing and PWA installation on an HTTPS deployment.

## How the prototype stores data

The first build stores pilot state in browser `localStorage`.

| Key | Purpose |
| --- | --- |
| `kidhr-text-lang` | App-text language |
| `kidhr-speech-lang` | Spoken-response and recognition language |
| `kidhr-user` | Random local browser identifier used to label submissions from this browser |
| `kidhr-welcomed` | First-run guide choice completed |
| `kidhr-claims` | Locally contributed route claims |
| `kidhr-reviews` | Reviews submitted from the browser |

This data remains on one browser profile. It is not synchronized between devices or users. Clearing site data removes it. Verify lists all saved route submissions and lets this browser record one prototype review per route. Counts show the saved local choice; the leading choice controls a grey Unverified, yellow Maybe, red Incorrect, or green Verified status. Ties and routes without a review stay Unverified. Deleting a route also removes its prototype review.

The local identifier associates contributions with this browser profile so the prototype can label where they were submitted. It is not authentication or a production security boundary. The prototype intentionally allows this browser to review its own submissions to demonstrate the reviewer flow; those votes cannot represent independent community reviewers.

## Voice and privacy behavior

Voice recognition is started only while a microphone control is held. Releasing or cancelling the press stops recognition. The application does not save raw audio.

Speech recognition follows the spoken-language selection. For Punjabi, kidhr requests the pa-IN locale and leaves recognition to the browser. The browser controls the recognition service and its accuracy, and recognized text remains editable. Raw audio is not saved by kidhr. English and Hindi spoken reply text goes through kidhr's speech endpoint to Microsoft's Edge TTS service. Punjabi speech uses browser/device speech synthesis; kidhr does not send Punjabi reply text to its online TTS endpoint. Voice availability and provider behavior depend on the browser and device. The Edge endpoint is unofficial and may change or be rate-limited.

When voice recognition is unsupported or permission is denied, the interface keeps typed input available. Confirmed text remains editable.

## Maps and routing behavior

The **Places in Amritsar** section contains a curated starter set of 43 prominent destinations rather than every named map feature. It spans major religious and heritage landmarks, parks, colleges and universities, transport hubs, Attari-Wagah, and selected services. Selection is informed by the [District Amritsar tourist-place listing](https://amritsar.nic.in/tourist-places/), its [colleges and universities directory](https://amritsar.nic.in/public-utility-category/universities/), [GNDU's affiliated-college list](https://online.gndu.ac.in/punjabi/pdf/affcolleges.pdf), institutional sources, and OpenStreetMap features. This seed list is not a community-verified catalogue; community contributions and verification are planned for a future version.

Every seeded name can be used as a standalone destination from the traveler's current location or as either endpoint in a from-to request. Other typed names are searched on demand through OpenStreetMap Nominatim, including the wider Amritsar-Attari area (31.50–31.80°N, 74.50–75.02°E). When multiple matches are found, the traveler chooses a pin before routing. Existing curated coordinates are retained for legacy landmarks; entries sourced from OSM retain object type and ID. For OSM ways and relations, a mapped center may represent a feature rather than its entrance. Map data is © OpenStreetMap contributors and is available under the ODbL.

The traveler selects Walk, Bicycle, Motorcycle, Scooter/moped, Car/auto-rickshaw, or Bus (road route); the selected Valhalla costing profile (`pedestrian`, `bicycle`, `motorcycle`, `motor_scooter`, `auto`, or `bus`) is used for geometry and turn instructions. Bus mode does not include public-transit schedules. Every trip, including the sample request in the optional guide, uses the same live routing flow for the confirmed endpoints and selected mode.

The application draws a path only after the routing service returns mapped geometry. If live routing fails, it clearly reports that no path was drawn and offers a retry. If place search fails or returns no match, the request stays visible so the user can edit it or contribute the place. The app does not invent entrances or route geometry.

### Landmark Memory ownership

Landmark Memory entries live in `landmark-memory.js` and include a relationship type, explanation, and source links. Kidhr maintainers update this file through reviewed code changes. Teach and Verify handle prototype route contributions only; neither feature writes to Landmark Memory. An unknown Memory search can still open Teach Route, and the interface explains that this does not add or change Memory entries. Place-search aliases remain in `amritsar-places.js` and do not automatically become Memory cards.

Public routing and tile services can be unavailable or rate-limited. A production deployment should use a supported routing provider or a maintained Amritsar routing service with appropriate capacity and usage terms. Vehicle restrictions and route suitability depend on the selected profile and the available OpenStreetMap access data.

## Deploy to Vercel

Import the repository into Vercel and use these settings.

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | `./` when this repository is imported directly |
| Build Command | Leave blank |
| Output Directory | Leave blank |
| Install Command | Leave blank or use the automatic default |
| Environment Variables | None |
| Production Branch | `main` |

Select **Deploy** after reviewing the settings. Vercel serves the static app, installs the speech function's Python dependency from `requirements.txt`, and applies the SPA rewrite and service-worker cache header from `vercel.json`.

After deployment, test microphone permission, maps, routing, sharing, refresh behavior, and installation from the generated HTTPS URL.

## Current limitations

The following capabilities are outside the current first build.

- Shared database persistence
- User accounts and secure authentication
- PostGIS landmark and route storage
- Row-level security
- Server-side validation and rate limiting
- Server speech-to-text fallback
- Shared multilingual alias management
- Photo evidence and moderated reports
- Real independent multi-user verification
- GPS progress tracking and off-route detection
- Background navigation and reliable wake-lock handling
- Field-validated Amritsar landmarks and route cues
- Production monitoring and analytics

The interface demonstrates contribution and verification behavior locally. It does not claim that a local vote makes a route Community Verified.

## Recommended production architecture

The next production phase should retain the current interaction model while moving trust-sensitive operations to server-controlled services.

- Use Supabase Auth for contributors and reviewers.
- Store landmarks, aliases, routes, ordered steps, claims, reviews, disputes, and profiles in Postgres with PostGIS.
- Apply row-level security and server validation for all writes.
- Reject self-reviews and duplicate votes in database constraints or trusted server functions.
- Discard raw audio after transcription.
- Validate route geometry against the selected mode’s OSM access rules.
- Require two independent positive confirmations, including one field-based review, before Community Verified status is possible.
- Add moderation and closure-report workflows before accepting public contributions.
- Cache reviewed route data for reliable low-connectivity use.

## Roadmap

The roadmap below describes a practical path from this interaction prototype to an Amritsar pilot. It is a planning guide rather than a promise that the listed work is already implemented.

### Phase 1 — strengthen the prototype

- Replace hard-coded request matching with a tested structured intent parser.
- Add focused ambiguity choices for places with similar names.
- Expand verified Amritsar landmarks and multilingual aliases from traceable map sources.
- Add field-verified landmark cues through a shared data model that works across supported routes and modes.
- Add automated interaction and responsive-layout tests.
- Move CDN assets into a controlled build or approved hosting setup where appropriate.

### Phase 2 — shared pilot backend

- Add Supabase Auth, Postgres, PostGIS, and row-level security.
- Create versioned schemas for landmarks, aliases, routes, steps, claims, reviews, and disputes.
- Move parsing, contribution, verification, and reporting writes behind validated endpoints.
- Add rate limiting, moderation tools, audit history, and safe photo evidence.
- Add server speech-to-text fallback while discarding raw audio after transcription.

### Phase 3 — field-ready Amritsar pilot

- Validate landmarks, entrances, and routes for each supported mode with local field testers.
- Test regional accents, code-switching, noisy streets, and low-connectivity recovery.
- Implement GPS progress, off-route detection, valid rerouting, and wake-lock behavior.
- Measure route completion, clarification quality, correction frequency, and user-reported trust.
- Publish privacy information and community contribution guidelines.

### Phase 4 — responsible expansion

- Review pilot evidence before adding another city or rural region.
- Build local moderation and alias-review processes for each new area.
- Preserve historical names without describing demolished landmarks as currently visible.
- Keep trust status, evidence, and disputes understandable to everyday users.

## Contributing with teammates

Before implementation, agree on the problem, value, scope, and expected behavior for each change.

Create a focused branch from the latest `main` unless the team has explicitly agreed to work directly on `main`.

```bash
git switch main
git pull origin main
git switch -c feat/short-description
```

Use `fix/short-description` for bug fixes. Keep unrelated edits out of the same branch.

Before opening a pull request:

1. Run `npm run check`.
2. Complete the relevant manual browser tests.
3. Test mobile, tablet, and desktop layouts when changing the interface.
4. Describe actual passes, failures, warnings, and untested behavior honestly.
5. Update this README when setup, architecture, storage, or deployment behavior changes.

Prefer concise Conventional Commit messages when practical.

```bash
git add .
git commit -m "feat: add landmark ambiguity choices"
git push -u origin feat/short-description
```

## Troubleshooting

### The page has no styling

Confirm the app is running through a local HTTP server and that `styles.css` returns successfully. On Vercel, confirm the repository root contains `index.html`, `styles.css`, and `vercel.json`.

### Voice input does not start

- Use `localhost` or an HTTPS deployment.
- Check browser microphone permission.
- Try current Chrome or Edge.
- Confirm another application is not exclusively using the microphone.
- Continue with the editable text input when speech recognition is unavailable.

### The map is blank

- Confirm the device is online.
- Check whether browser extensions block OpenStreetMap or CDN requests.
- Reload once after allowing network access.
- Continue with the visible route steps if tiles remain unavailable.

### The route line does not appear

The public Valhalla endpoint may be unavailable, rate-limited, or unable to return a route for the selected mode. All requests show the same retry path when routing fails. Do not replace missing geometry with a hand-drawn path.

### A contribution disappeared

Contributions are stored only in that browser profile. Private browsing, clearing site data, changing browsers, or changing devices removes access to them.

### A service-worker change looks stale

Close all open tabs for the site, reopen it, and reload. During development, browser developer tools can unregister the existing service worker and clear site storage.

## Attribution

Map data, the place catalogue, and tiles are provided by OpenStreetMap contributors. Live geometry for the selected travel mode is requested from the public Valhalla OpenStreetMap routing service. Leaflet provides browser map rendering.

Historical and colloquial relationships shown in Landmark Memory are maintained by the team and linked to their sources. Review those sources before publishing updates; route contributions do not edit the Memory list.
