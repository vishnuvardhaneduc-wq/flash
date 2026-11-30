# RailGaadi — Product Requirements Document (PRD)

**Version:** 1.1 (upgrade of v1.0) · **Status:** Development-ready · **Platform:** Responsive web app (desktop, tablet, mobile) · **Market:** India · **Design direction:** Apple Maps-inspired, white default theme, dark mode available · **Tagline:** *Know your train. Explore your journey.*

> **Companion documents:** `ARCHITECTURE.md` (technical design), `AGENTS.md` (rules for AI coding agents), `design.md` (design system — **must be supplied; referenced but not included with v1.0**).
> **Engineering assumption:** RailGaadi depends on external railway, geospatial and weather data. Live position, station timings and infrastructure data must come from licensed or otherwise authorized sources. The app must **never present simulated, inferred or stale information as verified live data**.

---

## 0. Changelog v1.0 → v1.1

| # | Change | Reason |
|---|---|---|
| 1 | Cleaned export artifacts (image captions, diagram CSS, placeholder numbers, chat-style intro text). | Document readability. |
| 2 | Every FR now has a **release tag** (MVP / 1.1 / 1.2) and **acceptance criteria**. | v1.0 had conflicting scope between roadmap and priority table. |
| 3 | Roadmap reconciled with prioritization: weather, elevation, geo discovery → 1.1; delay trend, rain along route, advanced animation → 1.2. | Resolves v1.0 inconsistency. |
| 4 | New **Data Truthfulness Principles** (§2) as a product-wide requirement. | Elevates the v1.0 "never present stale as live" rule to testable behavior. |
| 5 | Data model fixed: recurring schedules (time + day offset), `train_runs`, status snapshots, route table spec, place/route link, provider logs. | v1.0 could not represent daily timetables or per-journey history. |
| 6 | API additions: station detail, full timeline, own-share listing/revoke-by-id, account deletion, preferences, health. Position `source` enum defined. | v1.0 UI required data with no endpoint. |
| 7 | Auth clarified: **creating share links requires login**; anonymous favourites/recents are local with merge-on-login. | v1.0 ambiguous. |
| 8 | Added: provider selection criteria, data freshness rules, analytics/telemetry events, legal/disclaimer, localization stance, browser support, data retention, open-decisions register. | Production readiness gaps. |
| 9 | Tech choices where v1.0 gave options: Next.js Route Handlers, Prisma, MapLibre GL. | Remove decision paralysis for a solo build. |
| 10 | Env var corrections (public vs server). | Browser couldn't read v1.0 names. |

---

## 1. Product Vision

### 1.1 Overview
RailGaadi is a railway tracking and journey-intelligence platform. Instead of disconnected text timetables, it turns railway information into a visual experience: search a train, see its latest available position and status on an interactive map, understand delay and progress, explore elevation and geography along the route, and get weather for upcoming stations.

Five experiences: **(1) Live Train Tracking, (2) Immersive Journey Map, (3) Journey Analytics, (4) Smart Travel Companion, (5) Premium User Experience.** Tracking should feel as intuitive as Apple Maps.

### 1.2 Problem statement
Passengers struggle to see exactly where their train is; status is disconnected text; journey completion needs manual interpretation; delay impact is hard to grasp; weather at upcoming stations and attractions along the route are not conveniently accessible.

### 1.3 Target audience

| Audience | Needs |
|---|---|
| Daily commuters | Fast train location and delay |
| Long-distance passengers | Journey progress, upcoming stations |
| Tourists | Attractions, geography, weather |
| Families | Share train location with relatives |
| Railway enthusiasts | Route and journey analytics |
| Travel planners | Route conditions and destinations |

### 1.4 Goals
**Primary:** reliable live tracking; full route visualization; understandable delays; accurate upcoming ETAs; meaningful analytics; contextual travel information; premium responsive UX.
**Secondary:** repeat usage (favourites, recents); sharing; scalable data infrastructure; readiness for premium subscriptions.

### 1.5 Success metrics (proposed targets, to be calibrated against the chosen providers)

| Metric | Target |
|---|---|
| Train search success rate | ≥ 95 % |
| Tracking screen load | < 3 s |
| Search response (cached) | < 500 ms |
| Map initial render | < 3 s |
| API availability | 99.5 % (MVP) |
| Tracking data freshness | Per provider SLA; stale indicator beyond threshold |
| Share link success | ≥ 99 % |
| Crash rate | < 1 % |
| Core Web Vitals (p75) | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 |
| Mobile usability | No critical responsive defects |

### 1.6 Non-goals
Ticket booking/cancellation, payments, reservation management, seat availability prediction, automatic announcements, AI/ML delay prediction without validated historical data. **No AI/LLM feature exists in this product.**

---

## 2. Data Truthfulness Principles (product-wide, testable)

These apply to every module and override visual or convenience concerns.

| # | Principle | Required behavior |
|---|---|---|
| T1 | **Source labelled** | Every live value carries source and observation time; UI shows "Last updated". |
| T2 | **Actual ≠ estimated** | Times are visibly badged *Actual*, *Estimated* or *Scheduled*. |
| T3 | **GPS ≠ inferred** | Position source is one of `GPS`, `STATION_INFERRED`, `TIMETABLE_INFERRED`; inferred positions are labelled. |
| T4 | **Live ≠ mock** | Mock/demo data is permanently labelled "Demo data" and never counted as live. |
| T5 | **Stale is shown** | Beyond the freshness threshold (default 5 min, configurable) the UI shows a stale indicator. |
| T6 | **Last known retained** | A failed refresh never blanks the screen; last data stays with its timestamp. |
| T7 | **No invented data** | No ETA from assumed constant speed; no delay trend from one observation; no fabricated route path (use labelled station-to-station fallback); no manufactured weather/geography. |
| T8 | **Implausible data rejected** | Coordinates outside India or implying speed above a configurable limit (default 200 km/h) are not applied; last good position is kept and the event logged. |
| T9 | **History is immutable** | Recorded actual arrival/departure times are never silently overwritten. |
| T10 | **Approximation disclosed** | If a metric uses a fallback method (e.g., progress from station distance), the UI says "approximate". |

---

## 3. User Personas

| Persona | Goals | Pain points | Priority |
|---|---|---|---|
| **Daily commuter** (primary) | Find a train fast, see current station, delay, next ETA | Too much information, confusing status, slow UIs | Fast search, concise tracking |
| **Long-distance traveller** | Understand whole journey, upcoming stops, weather, share trip | Hard-to-read route, uncertain arrival, no geographic context | Journey map and analytics |
| **Tourist / explorer** | Nearby attractions, geography, weather | No convenient geographic info | Travel Companion |
| **Family member / follower** | Track a relative's train remotely via link | Repeatedly asking passengers | Shareable live tracking |

---

## 4. Functional Requirements

Release tags: **MVP** (P0/P1), **1.1**, **1.2**. "AC" = acceptance criteria.

### 4.1 Module 1 — Live Train Tracking

**Objective:** find any supported train and view its latest available position and running status.

**FR-001 Train search — MVP (P0)**
- Prominent input; accepts train number or name; partial matching; whitespace/case normalized; suggestions show number, name, origin → destination when available; keyboard navigation; recent searches shown; clear button.
- Flow: open dashboard → type → debounce (250–350 ms) → results → select → tracking screen.
- Validation: reject empty; max length 50; sanitize; arbitrary text is never a train number; ambiguous names show multiple results.
- States: loading = 3–5 skeleton rows; empty = "No trains found. Try searching with a different train name or number."; error and offline states.
- Edge cases: invalid number, similar names, API down, disconnected network, **out-of-order responses ignored**.
- AC: searching "12" and "raj" returns number-prefix and name matches respectively; keyboard-only selection works; a slow earlier response never overwrites a newer one.

**FR-002 Live train location — MVP (P0)**
- Provider position → map coordinates → marker; current station (when supported); next station; update timestamp; stale indicator; last known retained on failure.
- Position source labelled per T3; implausible points rejected per T8.
- AC: GPS vs inferred position are visually distinguishable; failed refresh keeps marker and shows time of last update.

**FR-003 Running status — MVP (P0)**

| Status | Meaning |
|---|---|
| On Time | Provider explicitly reports no delay |
| Delayed | Reported delay exists |
| Approaching | Approaching a station (when supported) |
| At Station | Currently at a station |
| Departed | Left the station |
| Completed | Journey completed |
| Unknown | Reliable status unavailable |

Display status, delay duration, current station, next station, last updated. Unmapped provider values → Unknown (never On Time by default).

**FR-004 ETA to upcoming stations — MVP (P0)**
Per station: name, code, scheduled arrival, estimated arrival, delay, distance (if available), arrival/departure status. Uses provider estimates only; if absent show "ETA unavailable". **Never assume constant speed.**

**FR-005 Distance analytics — MVP (P1)**
Total route distance, travelled, remaining, completion %: `progress = travelled / total × 100` (clamped 0–100).
Method precedence for travelled distance: route-snapped position → last departed station's distance → provider value → unavailable (shown as "—"). Inconsistent sources (> 5 % difference) flag "approximate".

**FR-006 Journey progress indicator — MVP (P0)**
Horizontal (desktop) / vertical or compact (mobile): start station, completed route, current position, remaining route, destination; updates on every refresh.

**FR-007 Automatic refresh — MVP (P0)**
Active tracking 30–60 s (configurable, within provider licensing/quota); reduced frequency in background tabs; exponential backoff with jitter on failure; manual refresh requests a fresh update (server may return cached data with its age if rate-limited).

**FR-008 Share live journey — MVP (P1)**
- Read-only URL `/share/{token}`; token unpredictable (≥ 256-bit random); only a hash is stored.
- **Creating, listing and revoking links requires login. Viewing requires no login.**
- Page shows train identity, route, latest status, last-update time; never exposes user information; `noindex`.
- Expiry: default 24 h, maximum 7 days, user selectable; revocation immediate; expired/revoked → "This shared journey is no longer available."; fallback when provider data unavailable.
- AC: revoked link stops working on next load; no user identifiers appear in page or API response.

### 4.2 Module 2 — Immersive Journey Map

**Objective:** a premium map where the complete route is understood visually. Map provider: **MapLibre GL** with configurable light/dark style URL; attribution shown.

**FR-009 Full-screen India map — MVP (P0):** interactive map covering India; boundaries; route geometry; resizing; responsive; attribution; selected train context preserved entering/exiting full screen.

**FR-010 Route visualization — MVP (P0):** completed segment = accent line with slight glow; remaining = muted/dashed. Geometry from a verified source; if unavailable show a station-to-station representation **labelled "approximate route"**.

**FR-011 Animated train marker — MVP (P0):** custom marker; smooth interpolation between valid updates; heading rotation when available; stable during refresh; anomalous jumps suppressed; accuracy/confidence indication when supported.

**FR-012 Current station highlight — MVP (P1):** station marker, name, arrival/departure state, highlight, nearby station markers; tapping opens station drawer.

**FR-013 Camera follow mode — MVP (P1):** toggle; keeps train visible with appropriate zoom and animated movement; **manual pan pauses follow and shows a Resume button**.

**FR-014 Zoom, rotate, pitch — MVP (P1):** zoom ±, drag, rotate, pitch, reset orientation (compass), recenter; graceful degradation on unsupported devices.

**FR-015 Route glow animation — 1.2 (static glow in MVP):** subtle, high contrast, no continuous GPU-heavy effects, disabled under reduced motion.

**FR-016 Map transitions and failure fallback — MVP basic / 1.2 advanced:** smooth init, route drawing, marker entrance, camera and fullscreen transitions. **Map failure fallback (MVP):** train identity, current/next station, journey progress, text route summary and Retry; a map failure never blocks core train information.

### 4.3 Module 3 — Journey Analytics

**FR-017 Journey completion — MVP (P1):** percentage, distance travelled/remaining, journey duration, estimated remaining duration (if available from provider ETA).

**FR-018 Live delay analysis — 1.2:** scheduled vs estimated arrival, current delay, delay over time, trend (improving / worsening / stable / insufficient data). Trend requires ≥ 3 observations spanning ≥ 15 min; never from a single observation. *Basic current delay is MVP (FR-003).*

**FR-019 Elevation profile — 1.1:** chart of elevation (m) vs distance along route; highest point highlighted; train position shown; tooltips.

**FR-020 Highest elevation — 1.1:** value, approximate location, distance from origin, nearby station/geographic reference; "approximate" when data incomplete.

**FR-021 Travel timeline — MVP (P1):** chronological stations with name, code, scheduled/actual/estimated arrival, departure, delay, status.

**FR-022 Station arrival history — MVP (P1):** previous stations with arrival info; actual vs estimated distinguished; preserved where data exists; virtualized/paginated for long journeys.

**FR-023 Statistics dashboard — MVP (P1):** reusable metric cards: completion, total distance, travelled, remaining, current delay, highest elevation (1.1), stations completed, stations remaining.

**FR-024 Route summary — MVP (P1):** concise **template-generated** (not AI) summary from verified data: origin, destination, total stations, distance, major stations, progress, geographic highlights (1.1).

**FR-025 Last-updated status — MVP (P0):** every analytics section shows its own data freshness (different data types may differ).

### 4.4 Module 4 — Smart Travel Companion (Release 1.1; rain along route 1.2)

**FR-026 Current station weather:** temperature, condition, humidity, wind, rain probability (if available), observation time.
**FR-027 Next station weather:** forecast for the estimated arrival time; resolve station coordinates; clearly "Forecast" vs "Current"; forecast timestamp.
**FR-028 Destination weather:** forecast for estimated arrival; if beyond horizon show nearest forecast and its time.
**FR-029 Rain along route (1.2):** route divided into sampled segments (~50 km, ≤ 12 samples); rain-risk segments highlighted (default ≥ 60 % probability); forecast timestamps; UI states they are *sampled points*, not continuous coverage. Sample times interpolate between provider ETAs, never constant speed.
**FR-030 Nearby geographical features:** rivers, lakes, mountains, ghats, bridges, tunnels — each with name, category, coordinates, approximate distance from route, description, source.
**FR-031 Monuments and attractions:** from a POI provider, grouped by route segment, with name, distance from route, category, short description.
**FR-032 Nearby cities and districts:** cities, towns, districts, major regions, explorable on the map. *"Nearby" means close to the route, not necessarily reachable from the station.*
**FR-033 Companion layout:** (1) current weather, (2) next-station forecast, (3) destination forecast, (4) rain along route, (5) geographic highlights, (6) attractions, (7) nearby cities/districts. Each section loads and fails independently. Empty state: "No travel information is available for this route yet." No manufactured data.

### 4.5 Module 5 — Premium User Experience

**FR-034 White theme — MVP:** default white; neutral background, white cards, subtle borders, dark primary text, blue accent, minimal shadows, consistent spacing (values from `design.md`).
**FR-035 Dark mode — MVP:** user switch + system preference; persisted (cookie + local) with **no theme flash**; semantic tokens; dark map style.
**FR-036 Micro-animations — MVP (basic):** hover, card interaction, search transitions, drawer and page transitions, animated counters, marker movement; durations per §6.12; reduced-motion respected.
**FR-037 Skeleton loading — MVP:** search, tracking dashboard, map, analytics cards, weather cards, timeline; skeletons match final dimensions (no layout shift).
**FR-038 Responsive mobile — MVP:** phone/tablet/desktop/large desktop; mobile: bottom navigation, full-screen map, draggable bottom sheet, touch-friendly controls, compact summary, responsive charts.
**FR-039 Recent searches — MVP (P1):** most recent first, no duplicates, clear-history with confirmation, configurable limit (default 10 local / 20 account). Anonymous = local storage; authenticated = account-synced; local items merged on first login.
**FR-040 Favourite trains — MVP (P1):** add/remove, list, latest available status with timestamp, immediate optimistic UI feedback; anonymous = local, authenticated = synced; confirm on remove.

---

## 5. Information Architecture

### 5.1 Structure
Home Dashboard · Live Tracking · Journey Map · Analytics · Travel Companion · Favourites · Recent Searches · Settings/Profile.

### 5.2 Navigation
Desktop sidebar: Overview, Track Train, Favourites, Recent Searches, Settings. Mobile bottom nav: Home, Track, Favourites, More. Analytics and Companion are reached from a selected train's tabs.

### 5.3 Routes

| Route | Screen | Auth |
|---|---|---|
| `/` | Home | none |
| `/search` | Search results | none |
| `/train/:trainId` | Live tracking | none |
| `/train/:trainId/map` | Immersive map | none |
| `/train/:trainId/analytics` | Analytics | none |
| `/train/:trainId/companion` | Travel companion | none |
| `/favourites` | Favourites | none (local) / synced when signed in |
| `/recent` | Recent searches | none (local) / synced |
| `/share/:token` | Public shared journey | none |
| `/settings` | Preferences, account | none; account actions need login |

`trainId` is an internal identifier. *Open decision OD-07: optional human-friendly `/train/by-number/:trainNumber` redirect.*

### 5.4 Tracking screen hierarchy
Identity → running status → current station → next station + ETA → journey progress → map → upcoming timeline → analytics → companion. **The first viewport must show the essentials without scrolling.**

---

## 6. UI/UX Specification

### 6.1 Design direction
Apple Maps-inspired map experience, Linear-style information hierarchy, Stripe-style analytical cards. Premium, minimal, trustworthy, responsive, smooth, data-focused, immersive. Tokens, typography, spacing and component specs live in `design.md` (required input).

### 6.2 Home dashboard
Header (logo, navigation, search access, theme switcher, profile). Main: welcome heading, large **Train Search Card** (placeholder "Search train by name or number…", search icon, clear button, recent suggestions, results dropdown), recent searches, favourites, **Continue tracking** (last opened trains, stored locally, max 3).

### 6.3 Search results
Cards with train number, name, origin, destination, departure/arrival when available, select action; loading, no-results, error states.

### 6.4 Live tracking screen
Desktop: header (identity + status) → interactive map (marker, route, stations) → journey summary (current station, next station, ETA, distance, progress, delay) → upcoming station timeline. Mobile: full-screen map with draggable bottom sheet (peek/half/full). Live values always show last-updated and demo/stale indicators.

### 6.5 Immersive map screen
Full-screen map, floating train info bar, floating zoom controls, recenter, follow toggle, map settings, expandable journey details. Light and dark map styles.

| Control | Action |
|---|---|
| Zoom ± | Zoom |
| Follow | Follow train |
| Recenter | Center train |
| Compass | Reset orientation |
| Fullscreen | Expand map |

### 6.6 Analytics screen
Heading + identity + last updated; metric cards (completion, total/covered/remaining distance, current delay); charts (progress, elevation, delay, timeline); tables (station arrival and departure history).

### 6.7 Travel Companion screen
Three weather cards (current, next, destination) → weather along route → categorized discovery cards (rivers/lakes, mountains/ghats, bridges/tunnels, attractions, nearby cities). Every location card has "View on map".

### 6.8 Favourites / Recents
Favourites: number, name, route, latest status, last updated, remove, open tracking. Recents: chronological list, identity, last-searched time, quick track, clear history.

### 6.9 Overlays
Share journey modal (with expiry selector and revoke), confirm remove favourite, confirm clear recents, map settings drawer, station information drawer, weather details drawer, attraction details drawer.

### 6.10 Responsive behavior

| Screen | Desktop | Mobile |
|---|---|---|
| Dashboard | Sidebar + content | Bottom navigation |
| Tracking | Map + side panel | Map + bottom sheet |
| Analytics | Multi-column grid | Single column |
| Companion | Multi-column cards | Stacked cards |
| Favourites | Table/list | Compact cards |
| Map | Full interactive | Full-screen touch |

Supported browsers: latest two versions of Chrome, Safari (iOS/macOS), Edge, Firefox; WebGL required for the map (fallback per FR-016).

### 6.11 Copy and states
Use exact empty-state copy given in FRs. Every data component defines loading, empty, error and (for live data) stale states.

### 6.12 Animation durations

| Interaction | Duration |
|---|---|
| Button hover | 150 ms |
| Card interaction / search dropdown | 180 ms |
| Drawer / page transition | 250 ms |
| Map camera movement | 400–700 ms |
| Counter animation | 600–900 ms |

Use selectively; respect `prefers-reduced-motion`.

---

## 7. Technical Architecture (summary — details in `ARCHITECTURE.md`)

### 7.1 Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router) + React + TypeScript |
| Styling / UI | Tailwind CSS, shadcn/ui, Lucide, Framer Motion |
| Maps | **MapLibre GL JS** (configurable tile/style provider) |
| Charts | Recharts |
| Backend | **Next.js Route Handlers**, modular monolith (NestJS only if later needed) |
| Database | PostgreSQL + PostGIS on Supabase |
| ORM | **Prisma** (parameterized raw SQL for PostGIS) |
| Auth | Supabase Auth |
| Cache / jobs | Redis, BullMQ |
| Realtime | HTTP polling in MVP; Supabase Realtime later |
| State | TanStack Query (server), Zustand (client), Context (theme/auth) |
| Validation | Zod |
| Hosting | Vercel (app), Render/Railway (worker, Redis), Supabase |
| Monitoring | Sentry, Web Vitals |
| Testing | Vitest, Testing Library, MSW, Playwright, axe |

### 7.2 Principles
Modular monolith; provider layer isolating all vendors and normalizing to internal models; server-side secrets; cache-aside with single-flight refresh; persisted observations; graceful degradation.

### 7.3 Backend modules
Authentication, Train search, Train tracking, Railway route, Station, Journey analytics, Weather, Geographical discovery, Favourites, Recent searches, Share journey — each with its own service, validation and data access.

### 7.4 Provider interfaces
`RailwayProvider` (searchTrains, getTrainStatus, getStationSchedule, getTrainRoute), `WeatherProvider` (getCurrentWeather, getForecast), `MapProvider` (getRouteGeometry, getElevationData), `GeoProvider` (getNearbyPlaces). All responses normalized; a `MockRailwayProvider` supports development and demos under principle T4.

### 7.5 Provider selection criteria (new)
A railway data provider may be adopted only if it provides: (1) licensed commercial use and permitted storage/redistribution; (2) running status with delay and ideally GPS or station-event positions; (3) train catalogue, schedules and station coordinates; (4) documented update frequency, rate limits and SLA; (5) an acceptable price at expected traffic; (6) stable identifiers. The same licensing review applies to weather, route geometry (attribution obligations, e.g. ODbL), elevation and POI sources.

---

## 8. API Design

Base: `/api/v1`; JSON; Zod validation; consistent envelopes; all timestamps ISO-8601 with timezone (stored UTC, shown in IST).

### 8.1 Envelopes
Success `{ "success": true, "data": {…}, "meta": { "requestId", "cache" } }`. Error `{ "success": false, "error": { "code", "message", "retryable", "requestId" } }`.
Codes: `INVALID_REQUEST`, `TRAIN_NOT_FOUND`, `STATION_NOT_FOUND`, `UNAUTHORIZED`, `FORBIDDEN`, `RATE_LIMITED`, `PROVIDER_UNAVAILABLE`, `STALE_DATA`, `RESOURCE_EXPIRED`, `INTERNAL_SERVER_ERROR`.

### 8.2 Endpoints

| Method | Path | Auth | Release | Purpose |
|---|---|---|---|---|
| GET | `/trains/search?q=` | – | MVP | Search by name/number |
| GET | `/trains/:trainId` | – | MVP | Identity + route metadata |
| GET | `/trains/:trainId/status` | – | MVP | Live status/position |
| GET | `/trains/:trainId/route` | – | MVP | Stations + geometry |
| GET | `/trains/:trainId/upcoming-stations` | – | MVP | ETAs |
| GET | `/trains/:trainId/timeline` | – | MVP | Full timeline/history (**new**) |
| GET | `/trains/:trainId/analytics` | – | MVP | Completion, distance, delay, summary |
| GET | `/trains/:trainId/elevation` | – | 1.1 | Elevation profile |
| GET | `/stations/:stationCode` | – | MVP | Station drawer data (**new**) |
| GET | `/weather/station/:stationCode?at=` | – | 1.1 | Current or forecast at time `at` |
| GET | `/weather/route/:trainId` | – | 1.2 | Sampled rain along route |
| GET | `/geo/nearby?trainId=&category=&limit=&cursor=` | – | 1.1 | Nearby places (categories: RIVERS, LAKES, MOUNTAINS, GHATS, BRIDGES, TUNNELS, MONUMENTS, ATTRACTIONS, CITIES, DISTRICTS) |
| GET/POST/DELETE | `/users/me/favourites[/:trainId]` | user | MVP | Favourites |
| GET/POST/DELETE | `/users/me/recent-searches` | user | MVP | Recents |
| PATCH | `/users/me/preferences` | user | MVP | Preferences (**new**) |
| DELETE | `/users/me` | user | MVP | Account deletion (**new**) |
| POST | `/shares` | user | MVP | Create share link (token returned once) |
| GET | `/shares/:token` | – | MVP | Public read-only journey |
| DELETE | `/shares/:token` | owner | MVP | Revoke by token |
| GET | `/users/me/shares` | user | MVP | List own links (**new**) |
| DELETE | `/users/me/shares/:shareId` | owner | MVP | Revoke by id (**new**) |
| GET | `/health` | – | MVP | Liveness (**new**) |

### 8.3 Status payload (illustrative values)
```json
{
  "success": true,
  "data": {
    "trainId": "internal-id",
    "runDate": "2026-11-29",
    "runningStatus": "DELAYED",
    "delayMinutes": 18,
    "currentStation": { "code": "XYZ", "name": "Current Station", "state": "DEPARTED" },
    "nextStation": { "code": "ABC", "name": "Next Station", "scheduledArrival": "...", "eta": "...", "etaSource": "PROVIDER" },
    "position": {
      "latitude": 17.0, "longitude": 82.0, "heading": 90,
      "source": "GPS", "observedAt": "...", "accuracyMeters": null, "anomaly": false
    },
    "dataOrigin": "LIVE_PROVIDER",
    "dataUpdatedAt": "...",
    "freshness": { "state": "FRESH", "ageSeconds": 42, "thresholdSeconds": 300 }
  }
}
```
Enums: `runningStatus` ON_TIME | DELAYED | APPROACHING | AT_STATION | DEPARTED | COMPLETED | UNKNOWN; `position.source` GPS | STATION_INFERRED | TIMETABLE_INFERRED; `dataOrigin` LIVE_PROVIDER | MOCK; `position` is `null` when none exists.

### 8.4 Other payloads
Search, route, upcoming stations, elevation, weather, geo payloads follow v1.0 shapes with additions: `freshness` on live data, `source` on every place, `nextCursor` on lists, `timestampKind` (ACTUAL | ESTIMATED | SCHEDULED) on timeline rows, `progress.method` (ROUTE_SNAP | STATION_BASED | PROVIDER | UNAVAILABLE) and `approximate` on analytics. Full contracts: `ARCHITECTURE.md` §8.

### 8.5 Caching and retry

| Data | Cache |
|---|---|
| Train metadata / search | 15–60 min |
| Route | 24 h – 7 d |
| Live position/status | 15–30 s |
| Station ETA | 30–60 s |
| Weather | current 5–15 min; forecast 30–60 min |
| Elevation / geographic features | 7–30 days |

Stale-while-revalidate where appropriate; bounded exponential backoff with jitter; honor `Retry-After`; never retry indefinitely.

---

## 9. Data Models

PostgreSQL + PostGIS. UUID primary keys; `timestamptz`; coordinates validated; provider source preserved.

| Table | Key columns / rules |
|---|---|
| `users` | id (= auth user id), email unique, display_name, preferences jsonb, timestamps. No credentials stored. |
| `stations` | id, station_code unique (uppercase), station_name, latitude, longitude. |
| `trains` | id, train_number unique (string), train_name, train_name_normalized, origin_station_id, destination_station_id, timestamps. |
| `train_stations` | train_id, station_id, sequence, scheduled_arrival_time, scheduled_departure_time (**time of day**), arrival/departure_day_offset, distance_from_origin_km. Unique (train_id, sequence). *(v1.0 used full timestamps — incorrect for recurring services.)* |
| `train_runs` (**new**) | train_id, run_date (IST origin-departure date), status. Unique (train_id, run_date). |
| `railway_routes` (**specified**) | train_id unique, geometry_geojson (simplified), geom (full-resolution geography), geometry_quality (VERIFIED \| STATION_ONLY), total_distance_km, elevation_profile jsonb, source, updated_at. |
| `train_positions` | train_id, run_id, lat, lng, heading?, source (GPS/inferred), accuracy_meters?, observed_at. Index (train_id, observed_at DESC). Append-only; retained 30 days. |
| `run_status_snapshots` (**new**) | run_id, running_status, delay_minutes, current/next station, data_origin, observed_at. Source for delay history. |
| `journey_events` | train_id, run_id, station_id, event_type (ARRIVAL/DEPARTURE), scheduled_at, actual_at?, estimated_at?, delay_minutes?, source. Unique (run_id, station_id, event_type). **actual_at is write-once.** |
| `favourites` | user_id, train_id, unique (user_id, train_id), cascade on user delete. |
| `recent_searches` | user_id, train_id, searched_at, unique (user_id, train_id) (upsert bumps time). |
| `share_links` | user_id, train_id, token_hash unique (SHA-256), expires_at, revoked_at?, created_at. |
| `weather_cache` | location key, kind (CURRENT/FORECAST), temperature, humidity, wind, rain probability, condition, forecast_at, provider_updated_at. Holds last-known value. |
| `geographical_places` | provider_place_id, name, category, geography point, description, source, updated_at. Unique (source, provider_place_id). |
| `route_places` (**new**) | route_id, place_id, distance_from_route_km, segment_index. |
| `provider_logs` (**new**) | provider, operation, http_status, error_code, latency_ms, request_id, created_at (14-day retention). |

```mermaid
erDiagram
  USERS ||--o{ FAVOURITES : saves
  USERS ||--o{ RECENT_SEARCHES : searches
  USERS ||--o{ SHARE_LINKS : creates
  TRAINS ||--o{ FAVOURITES : favourited
  TRAINS ||--o{ SHARE_LINKS : shared
  TRAINS ||--o{ TRAIN_STATIONS : stops_at
  STATIONS ||--o{ TRAIN_STATIONS : served
  TRAINS ||--o| RAILWAY_ROUTES : has
  TRAINS ||--o{ TRAIN_RUNS : runs
  TRAIN_RUNS ||--o{ TRAIN_POSITIONS : records
  TRAIN_RUNS ||--o{ RUN_STATUS_SNAPSHOTS : snapshots
  TRAIN_RUNS ||--o{ JOURNEY_EVENTS : events
  RAILWAY_ROUTES ||--o{ ROUTE_PLACES : near
  GEOGRAPHICAL_PLACES ||--o{ ROUTE_PLACES : listed
```

### 9.1 Data integrity
Unique train numbers and normalized station codes; ordered route sequences; validated coordinates; timezone-aware timestamps; provider source preserved; estimated vs actual distinguishable; history never silently overwritten (T9).

### 9.2 Data retention
Positions 30 days; provider logs 14 days; share links purged after expiry + 30 days; account deletion removes user data and links. *(Defaults — see OD-12.)*

---

## 10. Component Inventory

**Layout:** AppShell, Sidebar, MobileNavigation, Header, PageContainer, PageHeader, ThemeProvider, LoadingBoundary.
**Search:** TrainSearchInput, SearchDropdown, SearchResultCard, RecentSearchList, SearchEmptyState, SearchLoadingSkeleton.
**Train:** TrainHeader, TrainIdentityCard, RunningStatusBadge, DelayIndicator, CurrentStationCard, NextStationCard, StationTimeline, JourneyProgressBar, DistanceCard, LastUpdatedLabel, **DataOriginBadge** (Live / Demo / Inferred — new), **StaleBanner** (new).
**Map:** JourneyMap, TrainMarker, StationMarker, RoutePolyline, CompletedRoute, RemainingRoute, MapControls, MapLegend, CameraFollowButton, FullscreenMap, MapLoadingSkeleton, MapErrorFallback.
**Analytics:** AnalyticsDashboard, MetricCard, JourneyCompletionChart, ElevationChart, DelayChart, TravelTimeline, StationHistoryTable, RouteSummaryCard.
**Companion:** WeatherOverview, WeatherCard, WeatherForecast, RainAlongRoute, GeographicFeatureCard, AttractionCard, NearbyCityCard, PlaceDetailsDrawer.
**User:** FavouriteTrainCard, FavouriteButton, RecentSearchItem, ShareJourneyModal, ProfileMenu, SettingsPanel.
**Common:** Button, Input, Card, Badge, Tooltip, Dialog, Drawer, BottomSheet, Skeleton, EmptyState, ErrorState, Toast, Tabs, DropdownMenu, DataTable, ChartTooltip.

---

## 11. Non-Functional Requirements

### 11.1 Performance
Lazy-load map, elevation charts, analytics sections, weather and discovery; code-split by feature; memoize measured hot paths only; Redis + TanStack Query caching; search debounce 250–350 ms with cancellation; virtualization for long lists; infinite scroll only for historical lists (never core tracking); map: simplified geometry, `setData` updates, clustering, pause when hidden; WebP/AVIF lazy images; monitor FCP, LCP, INP, CLS, API latency, map init, provider failures, data freshness.

### 11.2 Security
- **Auth:** optional for tracking; required for synced favourites/recents, preferences, and share-link management. Roles: anonymous, authenticated, administrator (no admin UI in MVP).
- RLS enabled on all tables; user-owned tables restricted to owner; authorization additionally enforced in the service layer; parameterized queries; HTTPS only; Zod validation; rate limiting; CORS closed; security headers/CSP; request size limits.
- Secrets never in client bundle; `NEXT_PUBLIC_` only for public-by-design values; separate dev/prod credentials; rotation procedure.
- Rate limits (configurable): search 30/min, tracking 60/min, weather 30/min, geo 20/min, share creation 10/hour, public share view 60/min per IP.

### 11.3 Privacy
Collect minimal data; no user identity in shared links; account deletion; history clearing; no browser geolocation request; document provider data handling; privacy policy and terms before public launch.

### 11.4 Reliability and data integrity
Track source and freshness; separate estimates from confirmed values; monitor abnormal coordinate changes; handle provider outages; prevent duplicate background jobs; auditable provider error logs; availability 99.5 % target.

### 11.5 Accessibility (WCAG 2.2 AA)
4.5:1 / 3:1 contrast; visible focus; semantic HTML and heading hierarchy; keyboard operation of search, suggestions, navigation, dialogs, drawers, map controls and charts; accessible names; polite live regions for meaningful changes only; **non-map alternative** (current/next station, upcoming stations, progress, route summary, text highlights); `prefers-reduced-motion` disables marker pulse, route glow, counters and page transitions.

### 11.6 Localization
English only in MVP; UI strings centralized to allow Hindi/Telugu and other Indian languages later. Times in IST (24 h/12 h per user locale), distances in km, temperature °C.

### 11.7 Environment variables
```
NEXT_PUBLIC_APP_URL=
DATABASE_URL=            # pooled runtime connection
DIRECT_URL=              # migrations
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # server only; admin auth ops
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # public by design
REDIS_URL=
RAILWAY_PROVIDER=mock|<vendor>
RAILWAY_PROVIDER_API_KEY=
WEATHER_PROVIDER_API_KEY=
MAP_PROVIDER_TOKEN=
NEXT_PUBLIC_MAP_STYLE_URL_LIGHT=
NEXT_PUBLIC_MAP_STYLE_URL_DARK=
GEO_PROVIDER_API_KEY=
SENTRY_DSN=
```
Tunable thresholds (stale seconds, speed plausibility, TTLs, share expiry, recents limit) are listed in `ARCHITECTURE.md` §19.

### 11.8 Analytics and telemetry (new)
Privacy-respecting product events (no personal data in payloads): `search_performed`, `train_opened`, `map_opened`, `follow_mode_toggled`, `share_created`, `share_viewed`, `favourite_added`, `theme_changed`, `stale_data_shown`, `map_fallback_shown`, `provider_error`. Used to evaluate §1.5 metrics. Requires cookie/consent review before launch (OD-14).

### 11.9 Legal and disclaimer (new)
Display: "Train information is provided by third-party sources and may be delayed or inaccurate. Do not rely on RailGaadi for safety-critical decisions." Include map/data attributions required by providers (e.g., OpenStreetMap contributors). RailGaadi is not affiliated with Indian Railways unless a formal agreement exists.

---

## 12. Development Roadmap (reconciled with §13 scope)

| Phase | Weeks | Deliverable | Release |
|---|---|---|---|
| 1 Foundation | 1 | App shell, responsive nav, design tokens (`design.md`), DB schema + migrations, env validation, CI | MVP |
| 2 Search + live tracking | 2–3 | **Provider layer, normalizers, mock + fixtures first**; search; status/route/ETA APIs; persistence; freshness; tracking screen; polling; stale handling | MVP |
| 3 Journey map | 3–4 | Map, route split, marker, follow mode, controls, fullscreen, mobile optimization, fallback | MVP |
| 4a Analytics (core) | 5 | Progress, distance, timeline, station history, metric cards, route summary | MVP |
| 5 User features | 6 | Auth, favourites, recents, share + share page, settings, theme persistence | MVP |
| 6 Production readiness | 7–8 | Redis hardening, worker, rate limits, monitoring, tests, security + a11y review, mobile testing, deployment | MVP release |
| 7 Travel Companion + elevation | 9–10 | Weather, elevation, geographic discovery | 1.1 |
| 8 Advanced | 11+ | Delay trend, rain along route, advanced animations | 1.2 |

*(v1.0 compressed weather/elevation into the MVP timeline; v1.1 moves them after a reliable core.)*

Each phase ends with its acceptance criteria met: builds succeed; DB connection works; responsive layout; provider failures handled; timestamps visible; map failure fallback exists; secrets not exposed.

---

## 13. MVP Scope and Prioritization

| Feature | Priority | Release |
|---|---|---|
| Train search; live status; current/next station; ETA; journey map; route visualization; journey progress; auto-refresh | P0 | MVP |
| Recent searches; favourites; share journey; distance analytics; station timeline | P1 | MVP |
| Weather cards | P1 | 1.1 |
| Elevation profile; geographic discovery | P2 | 1.1 |
| Advanced delay analysis; rain along route; advanced map animations | P2 | 1.2 |

### MVP release acceptance criteria
- Search by number and name returns correct, unambiguous results.
- Tracking screen shows latest status, current and next station where available, ETA, last-updated time.
- Map renders a verified route (or labelled fallback); completed vs remaining differentiated; position represented per source (T3).
- Progress calculated correctly with approximation disclosed (T10).
- Refresh errors never destroy last known status (T6); stale indicator works (T5).
- Mock data is labelled (T4) — **live-tracking claims are made only once a licensed provider is integrated.**
- Favourites and recents work anonymously (local) and signed-in (synced, with merge).
- Share links: secure, read-only, expiring, revocable, no user data.
- Mobile layouts work; WCAG 2.2 AA core criteria satisfied; non-map alternative present.
- No credentials in the frontend; monitoring and error reporting configured; privacy policy, terms and disclaimer published.

---

## 14. Risks and Mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| No reliable licensed live-status API | Critical | Select provider against §7.5 before committing to live claims; ship with labelled demo data otherwise |
| Provider licensing/storage restrictions | Critical | Legal review of storage, caching, redistribution, share pages |
| Incorrect GPS | High | Validate, plausibility-check, timestamp every position |
| Incorrect ETA | High | Provider estimates only, labelled as estimates |
| API rate limits / cost | High | Redis cache, single-flight refresh, worker polling of tracked trains only |
| Incomplete route geometry | High | Verified source + labelled station fallback |
| High traffic | High | Redis, worker, horizontal scaling, polling decoupled from viewers |
| Map provider outage | Medium | Non-map fallback |
| Weather/geo API failure | Medium | Cached last-known with timestamp; section-level empty state |
| Historical data gaps | Medium | Show "unavailable", never fabricate analytics |
| Share-link abuse/scraping | Medium | Hashed tokens, expiry, revocation, per-IP limits, noindex |
| Missing `design.md` delays UI | Medium | Supply before Phase 1 ends |

### Critical external dependencies
Authorized train search and status; route and schedule data; route geometry; map tiles; weather; elevation; POI data — plus `design.md`.

---

## 15. Open Decisions Register (new)

| ID | Decision | Owner | Needed by | Interim default |
|---|---|---|---|---|
| OD-01 | Railway data provider | Product | Phase 2 start | Mock provider, labelled |
| OD-02 | Supply `design.md` | Product/Design | Phase 1 | Semantic tokens |
| OD-03 | Route geometry source and attribution | Product/Eng | Phase 3 | Station-only fallback |
| OD-04 | Weather, elevation, POI vendors | Product | Phase 7 | Interfaces + mocks |
| OD-05 | Map tile vendor and styles | Eng/Design | Phase 3 | Any MapLibre style |
| OD-06 | Sign-in methods | Product | Phase 5 | Email magic link + Google |
| OD-07 | Public train URL format (UUID vs train number) | Product | Phase 2 | UUID |
| OD-08 | Train catalogue source (seed vs on-demand sync) | Eng | Phase 2 | On-demand sync + persist |
| OD-09 | Stale threshold and polling interval | Eng | Phase 2 | 5 min / 45 s |
| OD-10 | Share expiry defaults | Product | Phase 5 | 24 h default, 7 d max |
| OD-11 | Admin role scope | Product | Post-MVP | None |
| OD-12 | Retention periods | Product/Legal | Phase 6 | §9.2 |
| OD-13 | Localization languages | Product | Post-MVP | English |
| OD-14 | Analytics tooling and consent | Product/Legal | Phase 6 | Event list §11.8 |

---

## 16. Glossary

**Run** — one journey of a train on a specific date. **Freshness** — age of a data point relative to its threshold. **GPS / inferred position** — measured vs derived from station events or timetable. **Single-flight** — only one in-flight provider refresh per train regardless of viewers. **Share token** — random secret in a share URL; only its hash is stored.

---

## 17. Final Product Definition

**RailGaadi** is not simply a train-status website; it is a visual railway tracking and journey-intelligence platform.

**Core experience:** search a train → open a live dashboard → explore the route on an immersive map → understand progress, delay and distance → discover weather and geography (1.1) → save favourites and share journeys.

**Recommended execution order:** (1) design system and shell, (2) train search and **railway data integration/normalization layer**, (3) live tracking dashboard, (4) journey map, (5) core analytics, (6) favourites/recents/sharing, (7) performance, testing, deployment, (8) Travel Companion and advanced analytics.

**Most important architectural decision:** build a reliable, truthful data integration and normalization layer before advanced map animation and analytics — every feature depends on its quality.
