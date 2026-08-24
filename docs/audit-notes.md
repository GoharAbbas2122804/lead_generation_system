# Lead generation system audit notes

## Repository baseline

The explicitly selected repository is `GoharAbbas2122804/lead_generation_system`. Its latest remote commit is `d169cd3` (`add uid ui ux improvements`). The remote branch contains the full Next.js lead system, including scraper, email discovery, API routes, Prisma schema, dashboard, leads workspace, pipeline, email, and settings pages.

## High-priority bugs found

The scraper UI sends `{ query, location, radiusKm }`, while the start endpoint expects `{ businessType, location, radius, maxResults, filters }`. The scraper UI polls `/api/scraper/jobs?jobId=...` for logs although the jobs route only implements a plain GET list, and it sends PATCH cancellation requests although that route has no PATCH handler. The UI expects `radiusKm` and `progress` fields while the stored job shape uses `radius`, `status`, `resultsCount`, and `progressMessage`.

The start route launches a fire-and-forget async scraper after returning the HTTP response. This can be terminated by normal serverless request lifecycle behavior. The scraper `run()` catches every failure and returns fabricated mock businesses, making failures appear like successful leads. The email discovery fallback invents `contact@domain` and `info@domain` addresses, which creates false contact data. `isSafeUrl()` blocks common IPv4 private ranges but does not resolve hostnames to prevent DNS rebinding/metadata access.

`addScrapedLeads()` has no duplicate check, always sets `isEmailVerified` to true, inserts every result into the in-memory store even if the database insert succeeds, and can throw while parsing malformed website URLs. `getLeads()` prefers DB data but falls back to seeded demo data, while activities and projects remain memory-only, so the UI can diverge after reloads. Stats mix persisted values with hard-coded or formula-generated estimates. The pipeline page omits `negotiation` even though the data model supports it.

## UI direction

Use a premium dark “signal room” command-center aesthetic: near-black ink background, warm off-white text, violet primary actions, mint success accents, amber attention states, mono labels for operational metadata, graph-paper texture, soft surface elevation, dense but breathable layouts, and stronger hierarchy. Keep high-frequency UI motion short and CSS-based; use GSAP only for page entrances, reveal groups, and restrained scroll-linked parallax. Respect `prefers-reduced-motion`.

## Official animation findings

The GSAP React guide recommends `useGSAP()` as a replacement for `useEffect()`/`useLayoutEffect()` with automatic `gsap.context()` cleanup. It recommends `contextSafe()` for animations created later in event handlers. The current Locomotive Scroll documentation describes V5 as Lenis-based with smooth scrolling enabled by default, no legacy `data-scroll-container`/`data-scroll-section` requirement, native scrollbar behavior, and performance optimizations through Intersection Observer.

## Sources

1. GSAP React guide: https://gsap.com/resources/React/
2. Locomotive Scroll documentation: https://scroll.locomotive.ca/docs/
3. Locomotive Scroll V4→V5 migration: https://scroll.locomotive.ca/docs/extras/migration-guide
4. Dashboard inspiration index: https://www.saasframe.io/categories/dashboard

## Browser verification

The local Next.js dashboard at `http://localhost:3000/dashboard` renders the redesigned LeadPilot shell, dark signal-room dashboard, navigation, KPI cards, pipeline chart, focus queue, and activity trail. The browser console showed no runtime exceptions after the page loaded. The browser tab still displays the starter title `Create Next App`, so root metadata should be updated before commit.

The final local browser smoke tests verified the `LeadPilot — Maps to momentum` title, branded shell, leads database, and scraper control room. The leads page correctly shows an empty-state when no database is configured; the scraper page shows the corrected business type, location, radius, result cap, website/email filters, latest-job card, progress bar, and terminal stream. No client runtime exception appeared during these route loads.

The demo-data browser smoke test verified five populated lead rows and a working export configurator. The dialog exposes 26 typed fields grouped into Identity, Contact, Location, Pipeline, and Source, with Recommended, All fields, Clear fields, CSV, and Excel workbook actions. The UI correctly reports 11 recommended fields selected by default.

The export dialog remained stable through preset and checkbox interactions in the browser. Its grouped selector UI, accessible close control, and CSV/Excel download actions stayed visible while the leads table remained intact behind the modal.

A browser click was issued against the CSV action in the populated export dialog. Chrome’s download history did not show a completed item, so the local Downloads directory is checked separately; pure export regression coverage already validates the generated CSV and workbook contents.

## Globe redesign design reference

The remote repository now includes `design.md`, which defines the required direction: a midnight canvas `#05060f`, frosted glass surfaces, blueprint grid, monochrome blue-white text, Void Violet `#663af3` for primary CTA use, 16px cards, 6px inputs/badges, pill buttons, generous 24px card padding, and display headings with a cool ice-highlight gradient. The globe targeting UI will use these tokens while adding geospatial signal visualization without introducing unrelated visual accents.

The local checkout was fast-forwarded to remote `main` at `2dc387e` so the implementation builds on the user’s latest design work rather than the earlier baseline.

## Globe research

The official `react-globe.gl` and `globe.gl` documentation supports the required interaction model: `onGlobeClick` returns latitude/longitude, `pointData`/`pointsData` renders location markers, `labelsData` renders location labels, and `ringsData` provides animated concentric rings. The component also supports camera point-of-view methods and `onControlsChange` for user rotation/zoom. The implementation will use a client-only dynamic import in Next.js, a location marker, rings for the selected radius, and a clear selected-area summary beside the globe. References: https://github.com/vasturiano/react-globe.gl and https://globe.gl/.

## Globe targeting browser verification

The local scraper route now renders a real animated WebGL globe canvas with a New York target marker, selected-market HUD, geographic coordinates, pulsing radius indicator, click-to-pin hint, location presets, 1–100 km radius control, result cap, and filters for business name, address/city, business summary, minimum Google rating, minimum review count, phone, email, and website. The browser console showed no client exceptions on initial load.

Manual globe interaction was verified in the browser: clicking the WebGL canvas updated the location input and HUD to `Custom pin 0.00°, 0.00°`, switched the location state to `Pinned`, and updated the displayed target coordinates without a console exception.
