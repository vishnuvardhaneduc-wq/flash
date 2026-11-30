# RailGaadi — ARCHITECTURE.md

> Technical architecture for **RailGaadi**, derived entirely from `PRD.md` (v1.0).
> Companion file: `AGENTS.md` (coding rules for AI agents). This file explains **what is built and how the pieces fit**; `AGENTS.md` explains **how to write the code**. Rules are not duplicated between them.

## 0. Conventions used in this document

| Label | Meaning |
|---|---|
| **[PRD]** | Stated in the PRD. |
| **[ASSUMPTION]** | PRD is silent or offers options; this document recommends a choice. Must be confirmed or overridden by the developer. |
| **[GAP]** | PRD is inconsistent or incomplete; resolution proposed in §22. |
| **MVP / 1.1 / 1.2 / FUTURE** | Release scope from PRD §14. MVP = P0 + P1 features. |

`FR-nnn` references point to PRD functional requirements. A full FR → implementation traceability matrix is in §13.12.

---

## 1. Project Overview

**RailGaadi** is a responsive web application (desktop, tablet, mobile; India-first) that turns railway data into a visual journey experience: search a train, see its latest available position and running status, explore the route on an Apple Maps-style map, understand delay/distance/elevation analytics, and get weather and geographical context along the way. Users can save favourites, keep recent searches, and share a read-only live link.

**Five product modules [PRD]:** (1) Live Train Tracking, (2) Immersive Journey Map, (3) Journey Analytics, (4) Smart Travel Companion, (5) Premium UX.

**Non-negotiable product principle [PRD]:** the app must **never present simulated, inferred, or stale data as verified live data**. Every live value carries a source, an observation timestamp and a freshness state. This principle shapes the whole architecture (§13.1, §16).

### 1.1 Release scope (reconciled with PRD §14)

| Release | Scope |
|---|---|
| **MVP** | Train search; live status; current/next station; ETAs; journey map + route; progress; auto-refresh; recent searches; favourites; share journey; distance analytics; station timeline; auth (Supabase); dark mode; skeletons; responsive/mobile; monitoring. |
| **1.1** | Weather cards (current/next/destination); elevation profile + highest elevation; geographical discovery (features, attractions, cities). |
| **1.2** | Advanced delay analysis (trend); rain along route; advanced map animations. |
| **FUTURE** | Supabase Realtime push, premium/SaaS subscriptions, admin console, push notifications, AI delay prediction (PRD non-goal until validated history exists). |

**Non-goals [PRD]:** ticket booking/cancellation, payments, reservation management, seat availability prediction, announcements, AI delay prediction.

### 1.2 Critical blocker [PRD §15]
No licensed live-running-status provider is selected. Until one is, development uses `MockRailwayProvider`, and **all mock-origin data is visibly labelled "Demo data"** in the UI. The railway integration/normalization layer is built **first** (PRD §16).

---

## 2. System Architecture Overview

**Style: modular monolith** [PRD §6.1] — one Next.js codebase deployed to Vercel, one separate Node worker process, managed PostgreSQL (Supabase) and Redis. No microservices.

Guiding decisions:

1. **Provider isolation.** All external data enters through adapters (`RailwayProvider`, `WeatherProvider`, `MapProvider`, `GeoProvider`) and is normalized into internal models. Nothing outside `src/server/providers/` knows vendor shapes.
2. **Server-side secrets.** Browsers never call railway/weather/geo providers; they call `/api/v1/*`.
3. **Cache-aside with request collapsing.** Redis absorbs provider load; a single-flight lock ensures one refresh per train regardless of viewer count (protects provider quotas).
4. **Truthful data model.** Estimated vs actual, GPS vs inferred, live vs mock, fresh vs stale are first-class fields, not UI guesses.
5. **Graceful degradation.** Map failure, weather failure, or provider outage never blocks core train information; last known values are retained with their timestamp.
6. **Persist observations.** Every accepted provider observation is stored (positions, status snapshots, actual arrivals) so history (FR-022) and delay trends (FR-018) exist from day one.

### 2.1 Module responsibilities

| Component | Responsibility |
|---|---|
| Next.js pages (RSC) | Route shells, SEO/meta, initial identity data, share page SSR. |
| React client | Interaction, map, charts, polling, local state, theme. |
| Route Handlers `/api/v1` | HTTP boundary: Zod validation, auth, rate limit, envelope, error mapping. No business logic. |
| Services | Business logic and orchestration (cache → DB → provider; analytics math). |
| Repositories | The only code that touches Prisma / raw SQL. |
| Providers | Vendor adapters + normalizers + retry/backoff + provider logging. |
| Worker (`workers/tracking-worker`) | Scheduled polling for actively tracked trains, retention jobs, data sync. Phase 7 for scale; MVP can run on-demand refresh only. |
| Supabase | PostgreSQL + PostGIS, Auth. |
| Redis | Cache, single-flight locks, rate limiting, BullMQ queues, "tracked trains" set. |

---

## 3. Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Browser - desktop, tablet, mobile"]
    UI["Next.js React UI"]
    MAP["MapLibre GL map"]
    STATE["TanStack Query and Zustand"]
  end

  subgraph Vercel["Vercel - Next.js modular monolith"]
    RSC["App Router pages - RSC"]
    API["Route Handlers /api/v1"]
    SVC["Service layer"]
    REPO["Repositories - Prisma"]
    PRV["Provider layer - adapters"]
  end

  subgraph Worker["Worker host - Render or Railway"]
    BULL["BullMQ tracking worker"]
  end

  subgraph Data["Managed data stores"]
    PG[("Supabase PostgreSQL + PostGIS")]
    REDIS[("Redis - cache, locks, queues")]
    AUTH["Supabase Auth"]
  end

  subgraph Ext["External providers"]
    RAIL["Railway data provider"]
    WX["Weather provider"]
    GEO["POI, elevation, route geometry"]
    TILES["Map tile provider"]
  end

  UI --> STATE
  STATE -->|"HTTPS JSON"| API
  UI --> RSC
  MAP -->|"tiles and style"| TILES
  UI -->|"sign in, session"| AUTH
  API --> SVC
  RSC --> SVC
  SVC --> REPO
  SVC --> PRV
  SVC --> REDIS
  REPO --> PG
  API -->|"verify JWT"| AUTH
  PRV --> RAIL
  PRV --> WX
  PRV --> GEO
  BULL --> REDIS
  BULL --> PRV
  BULL --> REPO
  API -.->|"mark train as tracked"| REDIS
```

---

## 4. Technology Stack and Justification

| Layer | Choice | Why | Status |
|---|---|---|---|
| Framework | Next.js (App Router) + React + TypeScript (strict) | One codebase for UI + API; RSC for fast first paint; Vercel-native. | [PRD] |
| Styling | Tailwind CSS + semantic CSS-variable tokens from `design.md` | Fast iteration; tokens make dark mode and theming trivial. | [PRD] |
| UI kit | shadcn/ui (Radix primitives) | Accessible dialogs/drawers/tabs out of the box (WCAG 2.2 AA). | [PRD] |
| Icons / motion | Lucide / Framer Motion | PRD durations (150–700 ms) map directly to Framer variants. | [PRD] |
| Maps | **MapLibre GL JS** with a configurable style URL | PRD allows Mapbox or MapLibre. MapLibre has no vendor lock-in, supports GeoJSON layers, rotate/pitch, custom light/dark styles; tile vendor is swappable via env. | [ASSUMPTION] |
| Charts | Recharts | Elevation/delay/progress charts; PRD. | [PRD] |
| Backend | **Next.js Route Handlers** (modular) | PRD allows "Next.js API / NestJS when needed". NestJS is unnecessary for a solo MVP; module boundaries give the same separation. | [ASSUMPTION] |
| Database | PostgreSQL on Supabase + PostGIS | Relational integrity + geospatial queries. | [PRD] |
| ORM | **Prisma** (raw SQL via `Prisma.sql` for PostGIS) | PRD allows Prisma or Drizzle; folder tree already contains `prisma/schema.prisma`. PostGIS types are unsupported by Prisma models, so geography columns are accessed via parameterized raw SQL. | [ASSUMPTION] |
| Auth | Supabase Auth via `@supabase/ssr` (email magic link/OTP + Google OAuth) | PRD mandates Supabase Auth; login methods unspecified. | [PRD] + [ASSUMPTION] |
| Cache / queue | Redis (managed, TCP) + `ioredis`, BullMQ, `rate-limiter-flexible` | BullMQ needs TCP Redis; one instance serves cache, locks, queues and rate limits. | [PRD] + [ASSUMPTION] |
| Realtime | **HTTP polling via TanStack Query** for MVP; Supabase Realtime later | FR-007 specifies polling (30–60 s). Provider data rarely changes faster, so push adds cost without benefit. | [ASSUMPTION] |
| Client state | TanStack Query (server state), Zustand (client state), React Context (theme/auth) | PRD §6.7. | [PRD] |
| Validation | Zod (shared schemas) | PRD. | [PRD] |
| Geo math | `@turf/*` (modular imports: `length`, `along`, `nearest-point-on-line`, `simplify`, `bbox`) | Route progress, snapping, simplification without PostGIS round trips. | [ASSUMPTION] |
| Monitoring | Sentry (+ Vercel Analytics/Speed Insights for Web Vitals) | PRD. | [PRD] |
| Hosting | Vercel (app, region near India e.g. `bom1`), Render/Railway (worker, Redis), Supabase (`ap-south-1`) | Low latency for Indian users. | [PRD] + [ASSUMPTION] regions |
| Testing | Vitest, Testing Library, MSW, Playwright, axe-core | Fits PRD `tests/{unit,integration,e2e}`. | [ASSUMPTION] |
| Package manager | pnpm | Fast, deterministic. | [ASSUMPTION] |

---

## 5. Frontend Architecture

### 5.1 Rendering strategy per route [PRD §4.3]

| Route | Screen | Rendering | Notes |
|---|---|---|---|
| `/` | Home | RSC shell + client widgets | Search card, recents, favourites, "continue tracking" (client local state). |
| `/search?q=` | Search results | Client query | Debounced; stale responses ignored. |
| `/train/[trainId]` | Live tracking | RSC identity + client polling | Hierarchy per PRD §4.4; first viewport shows identity, status, next station, progress without scrolling. |
| `/train/[trainId]/map` | Immersive map | Client (dynamic import, `ssr:false`) | Map bundle loaded only here. |
| `/train/[trainId]/analytics` | Analytics | Client, lazy sections | Charts lazy-loaded. |
| `/train/[trainId]/companion` | Travel companion | Client, lazy sections | Weather + geo. |
| `/favourites`, `/recent` | Saved trains / history | Client | Local (anon) or server (authed). |
| `/share/[token]` | Public share | **Server-rendered** + client polling | `noindex`, `Referrer-Policy: no-referrer`, no auth. |
| `/settings` | Preferences | Client | Theme, clear history, account deletion. |

`trainId` in URLs is the **internal UUID** [PRD §7]. [GAP] Public URLs with UUIDs are not human-friendly; see §22 (optional `/train/by-number/:trainNumber` redirect).

### 5.2 Layout

- `AppShell` → desktop `Sidebar` (Overview, Track Train, Favourites, Recent Searches, Settings) / mobile `MobileNavigation` (Home, Track, Favourites, More). Analytics and Companion are reached from the selected train's tabs [PRD §4.2].
- Tracking screen: desktop = map + side panel; mobile = full-screen map + draggable `BottomSheet` (snap points: peek / half / full).
- Breakpoints follow `design.md` (mobile-first). Large-desktop uses max-width containers.

### 5.3 Feature-based code organization

- `components/<domain>/` — **presentational** components from PRD §9 (props in, JSX out, no fetching).
- `features/<feature>/` — **data-aware** containers, hooks, query definitions and store slices that compose those components (`train-search`, `live-tracking`, `journey-map`, `journey-analytics`, `travel-companion`, `favourites`, `sharing`).
- `hooks/` — cross-feature hooks (PRD §6.9 list: `useTrainSearch`, `useTrainStatus`, `useTrainRoute`, `useJourneyProgress`, `useStationTimeline`, `useWeather`, `useNearbyPlaces`, `useFavourites`, `useRecentSearches`, `useMapCamera`, `useTrainFollowMode`, `useShareJourney`, `useTheme`).

### 5.4 State management [PRD §6.7]

| State | Owner |
|---|---|
| Train status, route, stations, analytics, weather, places, favourites (authed), recents (authed) | **TanStack Query** (never copied into Zustand) |
| Selected train, map camera, follow mode, analytics tab, search input, drawer open state | **Zustand** (small slices per feature) |
| Theme, auth session | **React Context** |
| Anonymous favourites/recents, last tracked train | `localStorage` behind a storage adapter (§13.10) |

### 5.5 Data fetching and polling (FR-007)

- One `useTrainStatus(trainId)` query with `refetchInterval` computed from config (`30–60 s` active), **doubled/tripled when `document.hidden`**, and **exponential backoff with jitter** after consecutive failures. Manual refresh calls `refetch()` and sends `?fresh=1` (server still enforces provider quota and returns cached data with its age if the lock is held).
- On error, TanStack Query keeps previous `data`; UI shows last known values + "Couldn't refresh — showing data from HH:MM" (never blanks the screen).
- Search: debounce 250–350 ms; `AbortController` + query-key-scoped results so a late response for an old query is discarded (FR-001 edge case).
- `AbortSignal` timeouts on client fetches (10 s).

### 5.6 Map architecture (Module 2)

- `JourneyMap` owns one MapLibre instance, created once; **data updates go through `source.setData()`**, never by recreating the map (PRD §10.8).
- GeoJSON sources: `route-completed`, `route-remaining`, `stations`, `train`, `places` (clustered).
- Layers: remaining route (muted/dashed), completed route (accent + glow via a wider blurred underlay line), station circles/labels, current-station highlight, train marker (custom HTML marker or symbol layer with `icon-rotate` from heading).
- `useMapCamera` and `useTrainFollowMode`: follow mode eases to the train (400–700 ms); `dragstart`/`wheel` user gestures call `pauseFollow()` and show a "Resume" button (FR-013).
- Marker interpolation: `requestAnimationFrame` tween between last and new accepted position; skipped when the server flags `positionAnomaly` or reduced-motion is on (FR-011, FR-015).
- Theming: separate light/dark style URLs from env; switching theme swaps style and re-adds sources/layers in `style.load`.
- Failure: `MapErrorFallback` renders identity, current/next station, progress and a text route summary with Retry (FR-016, §12.4 of PRD). Map error boundary + provider `error` event handling.
- Reduced motion: disables glow pulse, marker pulse, route-draw animation, counters.

### 5.7 Theming (FR-034/035)
Semantic CSS variables (`--bg`, `--surface`, `--border`, `--text`, `--accent`, …) from `design.md`; white default; theme stored in a **cookie** (read on the server to render the correct class → no flash) and mirrored to `localStorage`; "system" follows `prefers-color-scheme`.

### 5.8 Loading, empty, error states (FR-037)
Every data component has a skeleton matching final dimensions (search rows ×3–5, tracking dashboard, map, analytics cards, weather cards, timeline), an `EmptyState`, and an `ErrorState` with retry. `LoadingBoundary` wraps Suspense + error boundary.

---

## 6. Backend Architecture

### 6.1 Layering (every endpoint)

```
Route Handler  →  Zod parse (params/query/body)  →  auth + rate limit  →  Service  →  Repository (DB) / Provider (external) / Cache
                                                                          ↓
                                                      DTO mapper → success envelope  (errors → AppError → error envelope)
```

### 6.2 Backend modules [PRD §6.4–6.5]

| # | Module | Service | Owns (tables) | Depends on |
|---|---|---|---|---|
| 1 | Authentication | `AuthService` (session/user resolution, account deletion) | `users` | Supabase Auth |
| 2 | Train search | `TrainSearchService` | `trains` (read) | Train, Redis |
| 3 | Train tracking | `LiveTrackingService` | `train_runs`, `train_positions`, `run_status_snapshots`, `journey_events` | RailwayProvider, Station, Route, Redis |
| 4 | Railway route | `RailwayRouteService` | `railway_routes` | RailwayProvider, MapProvider |
| 5 | Station | `StationService` | `stations`, `train_stations` | RailwayProvider |
| 6 | Journey analytics | `JourneyAnalyticsService` | — (derived) | Tracking, Route, Station |
| 7 | Weather | `WeatherService` | `weather_cache` | WeatherProvider, Station, Tracking, Route |
| 8 | Geo discovery | `GeoDiscoveryService` | `geographical_places`, `route_places` | GeoProvider, Route |
| 9 | Favourite | `FavouriteService` | `favourites` | Train |
| 10 | Recent search | `RecentSearchService` | `recent_searches` | Train |
| 11 | Share journey | `ShareService` | `share_links` | Tracking, Route |
| — | Train (core) | `TrainService` | `trains` | RailwayProvider |

**Dependency rule:** modules may depend "downward" only (Analytics → Tracking → Route/Station → Providers). No circular imports; shared logic goes to pure functions in `src/utils/` or `src/server/lib/`.

```mermaid
flowchart LR
  Share --> Tracking
  Share --> Route
  Analytics --> Tracking
  Analytics --> Route
  Analytics --> Station
  Weather --> Tracking
  Weather --> Station
  Weather --> Route
  Geo --> Route
  Tracking --> Station
  Tracking --> Route
  Search --> Train
  Favourite --> Train
  Recent --> Train
  Train --> Provider["Providers"]
  Route --> Provider
  Station --> Provider
  Tracking --> Provider
  Weather --> Provider
  Geo --> Provider
```

### 6.3 Cross-cutting server utilities (`src/server/lib/`)
`cache.ts` (get/set/SWR/single-flight), `rate-limit.ts`, `errors.ts` (`AppError`), `envelope.ts`, `auth.ts` (`getUserOrNull`, `requireUser`), `logger.ts` (structured, request-id), `time.ts` (IST helpers), `retry.ts` (bounded exponential backoff + jitter, honors `Retry-After`).

### 6.4 Tracking worker (`workers/tracking-worker`) — Phase 7
- API marks a train "tracked" on every status request: `ZADD tracked:trains <now> <trainId>` (cheap, no queue call from serverless).
- Repeatable BullMQ job (every 30–60 s, config) reads trains with `lastViewed` inside `TRACKED_TRAIN_TTL_MINUTES`, polls the provider in batches within quota, writes positions/snapshots/events and refreshes the Redis cache. Job IDs are deterministic (`track:<trainId>`) to prevent duplicate jobs (PRD §11.9).
- Other jobs: retention cleanup (positions > 30 days [ASSUMPTION]), expired share-link purge, static data sync (trains/stations/schedules) per provider policy.
- Before the worker exists (Phases 2–6), `LiveTrackingService` performs the same refresh **on demand** behind a single-flight Redis lock. Same code path, different trigger.

---

## 7. Database Architecture

PostgreSQL (Supabase) + PostGIS. All timestamps are `timestamptz` (UTC); India is displayed in `Asia/Kolkata` [PRD §8.3 timezone-aware].

### 7.1 ER diagram

```mermaid
erDiagram
  USERS ||--o{ FAVOURITES : saves
  USERS ||--o{ RECENT_SEARCHES : searches
  USERS ||--o{ SHARE_LINKS : creates
  TRAINS ||--o{ FAVOURITES : favourited
  TRAINS ||--o{ RECENT_SEARCHES : searched
  TRAINS ||--o{ SHARE_LINKS : shared
  TRAINS ||--o{ TRAIN_STATIONS : stops_at
  STATIONS ||--o{ TRAIN_STATIONS : served
  STATIONS ||--o{ TRAINS : origin_or_destination
  TRAINS ||--o| RAILWAY_ROUTES : has_route
  TRAINS ||--o{ TRAIN_RUNS : runs
  TRAIN_RUNS ||--o{ TRAIN_POSITIONS : records
  TRAIN_RUNS ||--o{ RUN_STATUS_SNAPSHOTS : snapshots
  TRAIN_RUNS ||--o{ JOURNEY_EVENTS : events
  STATIONS ||--o{ JOURNEY_EVENTS : at_station
  RAILWAY_ROUTES ||--o{ ROUTE_PLACES : near
  GEOGRAPHICAL_PLACES ||--o{ ROUTE_PLACES : listed_in

  USERS {
    uuid id PK
    string email
    string display_name
    jsonb preferences
    timestamptz created_at
    timestamptz updated_at
  }
  TRAINS {
    uuid id PK
    string train_number UK
    string train_name
    string train_name_normalized
    uuid origin_station_id FK
    uuid destination_station_id FK
    timestamptz created_at
    timestamptz updated_at
  }
  STATIONS {
    uuid id PK
    string station_code UK
    string station_name
    decimal latitude
    decimal longitude
    timestamptz created_at
  }
  TRAIN_STATIONS {
    uuid id PK
    uuid train_id FK
    uuid station_id FK
    int sequence
    time scheduled_arrival_time
    time scheduled_departure_time
    int arrival_day_offset
    int departure_day_offset
    decimal distance_from_origin_km
  }
  RAILWAY_ROUTES {
    uuid id PK
    uuid train_id FK
    jsonb geometry_geojson
    geography geom
    string geometry_quality
    decimal total_distance_km
    jsonb elevation_profile
    string source
    timestamptz updated_at
  }
  TRAIN_RUNS {
    uuid id PK
    uuid train_id FK
    date run_date
    string status
    timestamptz created_at
  }
  TRAIN_POSITIONS {
    uuid id PK
    uuid train_id FK
    uuid run_id FK
    decimal latitude
    decimal longitude
    decimal heading
    string source
    decimal accuracy_meters
    timestamptz observed_at
    timestamptz created_at
  }
  RUN_STATUS_SNAPSHOTS {
    uuid id PK
    uuid run_id FK
    string running_status
    int delay_minutes
    uuid current_station_id FK
    uuid next_station_id FK
    string data_origin
    timestamptz observed_at
  }
  JOURNEY_EVENTS {
    uuid id PK
    uuid train_id FK
    uuid run_id FK
    uuid station_id FK
    string event_type
    timestamptz scheduled_at
    timestamptz actual_at
    timestamptz estimated_at
    int delay_minutes
    string source
    timestamptz created_at
  }
  FAVOURITES {
    uuid id PK
    uuid user_id FK
    uuid train_id FK
    timestamptz created_at
  }
  RECENT_SEARCHES {
    uuid id PK
    uuid user_id FK
    uuid train_id FK
    timestamptz searched_at
  }
  SHARE_LINKS {
    uuid id PK
    uuid user_id FK
    uuid train_id FK
    string token_hash UK
    timestamptz expires_at
    timestamptz revoked_at
    timestamptz created_at
  }
  WEATHER_CACHE {
    uuid id PK
    string location_id
    decimal latitude
    decimal longitude
    string kind
    decimal temperature_c
    decimal humidity
    decimal wind_speed_kph
    decimal rain_probability
    string condition
    timestamptz forecast_at
    timestamptz provider_updated_at
  }
  GEOGRAPHICAL_PLACES {
    uuid id PK
    string provider_place_id
    string name
    string category
    geography geom
    string description
    string source
    timestamptz updated_at
  }
  ROUTE_PLACES {
    uuid route_id FK
    uuid place_id FK
    decimal distance_from_route_km
    int segment_index
  }
  PROVIDER_LOGS {
    uuid id PK
    string provider
    string operation
    int http_status
    string error_code
    int latency_ms
    string request_id
    timestamptz created_at
  }
```

### 7.2 Table specifications

Tables from PRD §8.2 are kept; **additions/changes are marked [ASSUMPTION]** and explained in §22.

- **users** — `id UUID PK` = `auth.users.id` (inserted via DB trigger on signup), `email UNIQUE`, `display_name`, `preferences JSONB DEFAULT '{}'` [ASSUMPTION], `created_at`, `updated_at`. No credentials stored (managed by Supabase Auth).
- **stations** — `id PK`, `station_code UNIQUE` (uppercase, trimmed), `station_name`, `latitude`, `longitude` (validated, CHECK within India bounds), `created_at`.
- **trains** — `id PK`, `train_number UNIQUE` (string, preserves leading zeros), `train_name`, `train_name_normalized` [ASSUMPTION: lowercase, collapsed whitespace, for search], `origin_station_id FK`, `destination_station_id FK`, timestamps. Indexes: `pg_trgm` GIN on `train_name_normalized`; btree on `train_number` (prefix search via `LIKE 'q%'`).
- **train_stations** — `id PK`, `train_id FK`, `station_id FK`, `sequence INT`, `scheduled_arrival_time TIME NULL`, `scheduled_departure_time TIME NULL`, `arrival_day_offset INT`, `departure_day_offset INT`, `distance_from_origin_km DECIMAL`. **UNIQUE `(train_id, sequence)`**, UNIQUE `(train_id, station_id, sequence)`. [GAP] PRD defines `scheduled_arrival TIMESTAMP`, which cannot represent a recurring timetable; replaced by time-of-day + day offset and resolved against `train_runs.run_date` (IST) at read time.
- **train_runs** [ASSUMPTION, new] — `id PK`, `train_id FK`, `run_date DATE` (origin departure date, IST), `status`, `created_at`. **UNIQUE `(train_id, run_date)`**. Needed so positions, events and history belong to *one journey*, not to the train forever (multi-day trains, FR-022).
- **railway_routes** — `id PK`, `train_id FK UNIQUE`, `geometry_geojson JSONB` (simplified LineString for the client), `geom geography(LineString,4326)` (full-resolution, for SQL), `geometry_quality` (`VERIFIED` | `STATION_ONLY`), `total_distance_km`, `elevation_profile JSONB NULL` (cached samples), `source`, `updated_at`. GiST index on `geom`. Defined in the ER diagram of the PRD but not in §8.2 — specified here.
- **train_positions** — per PRD (`train_id`, `lat`, `lng`, `heading NULL`, `source`, `accuracy_meters NULL`, `observed_at`, `created_at`) **plus `run_id FK`**. Indexes: `(train_id, observed_at DESC)`, `observed_at`. `source ∈ GPS | STATION_INFERRED | TIMETABLE_INFERRED`. Append-only. Retention 30 days [ASSUMPTION]; partition by month if volume demands.
- **run_status_snapshots** [ASSUMPTION, new] — append-only record written when status, delay or station changes (and at least every N minutes): `run_id`, `running_status`, `delay_minutes`, `current_station_id`, `next_station_id`, `data_origin (LIVE_PROVIDER|MOCK)`, `observed_at`. Source of the delay-over-time series (FR-018). Index `(run_id, observed_at)`.
- **journey_events** — per PRD (`train_id`, `station_id`, `event_type ∈ ARRIVAL|DEPARTURE`, `scheduled_at`, `actual_at NULL`, `estimated_at NULL`, `delay_minutes NULL`, `source`, `created_at`) **plus `run_id FK`**. UNIQUE `(run_id, station_id, event_type)`. **Integrity rule:** `estimated_at` may be updated; `actual_at`, once set, is **write-once** (enforced in the repository + a DB trigger). Satisfies PRD §8.3 "historical observations must not be silently overwritten".
- **favourites** — `id`, `user_id FK ON DELETE CASCADE`, `train_id FK`, `created_at`; **UNIQUE `(user_id, train_id)`**.
- **recent_searches** — `id`, `user_id FK ON DELETE CASCADE`, `train_id FK`, `searched_at`; **UNIQUE `(user_id, train_id)`** [ASSUMPTION: upsert bumps `searched_at`, prevents duplicates per FR-039]. Capped per user (config, default 20).
- **share_links** — `id`, `user_id FK ON DELETE CASCADE`, `train_id FK`, `token_hash UNIQUE` (SHA-256 of the raw token; raw token shown once), `expires_at`, `revoked_at NULL`, `created_at`.
- **weather_cache** [PRD] — adds `kind (CURRENT|FORECAST)`, `condition`; UNIQUE `(location_id, kind, forecast_at)`. `location_id` = rounded lat/lon key (2 decimals). Redis is the hot cache; this table holds the **last known** value so a provider outage can show a timestamped cached forecast (PRD §15).
- **geographical_places** — per PRD with `geom geography(Point,4326)` instead of lat/lon decimals [ASSUMPTION]; UNIQUE `(source, provider_place_id)`; GiST on `geom`.
- **route_places** [ASSUMPTION, new] — materialized "near route" result: `route_id`, `place_id`, `distance_from_route_km`, `segment_index`; PK `(route_id, place_id)`. Computed once per route via `ST_DWithin`/`ST_Distance` on `geography` and refreshed on the geo cache TTL.
- **provider_logs** [ASSUMPTION, new] — auditable provider outcomes (PRD §11.9): `provider`, `operation`, `http_status`, `error_code`, `latency_ms`, `request_id`, `created_at`. Retention 14 days.

### 7.3 Row Level Security [PRD §11.3]
- RLS **enabled on every table**.
- `users`, `favourites`, `recent_searches`, `share_links`: policies `user_id = auth.uid()` (select/insert/update/delete).
- Reference/derived tables (`trains`, `stations`, `train_stations`, `railway_routes`, `weather_cache`, `geographical_places`, `route_places`, `train_positions`, `run_status_snapshots`, `journey_events`, `provider_logs`): **no public policies** (deny by default); only the server touches them.
- **Important:** Prisma connects with a privileged DB role and **bypasses RLS**. Therefore authorization is enforced in the service layer (`userId` from the verified Supabase JWT on every user-scoped query). RLS is defense-in-depth for any direct Supabase client access. The browser uses `supabase-js` for **auth only**, never for data queries.

### 7.4 Connection strategy
`DATABASE_URL` = Supabase pooled connection (PgBouncer, transaction mode, `?pgbouncer=true`) for serverless runtime; `DIRECT_URL` = direct connection for `prisma migrate`. Prisma client is a module-level singleton. PostGIS enabled via migration (`CREATE EXTENSION IF NOT EXISTS postgis; pg_trgm;`).

---

## 8. API Architecture and Endpoint Definitions

### 8.1 Conventions [PRD §7]
- Base path `/api/v1`, JSON only, Zod validation on params/query/body, ISO-8601 timestamps with `+05:30` offset in responses (stored UTC).
- Success: `{ "success": true, "data": {...}, "meta": { "requestId": "...", "cache": "HIT|MISS|STALE" } }` — `meta` is an additive extension [ASSUMPTION].
- Error: `{ "success": false, "error": { "code", "message", "retryable", "requestId" } }` [PRD §7.13].
- Every live payload carries `dataUpdatedAt` and a server-computed `freshness` object `{ state: "FRESH"|"STALE"|"UNAVAILABLE", ageSeconds, thresholdSeconds }` [ASSUMPTION; default stale threshold 5 min, configurable].
- Auth: Supabase session cookie (verified server-side). Public endpoints work anonymously.

### 8.2 Error code → HTTP status

| Code | HTTP | Retryable |
|---|---|---|
| `INVALID_REQUEST` | 400 | no |
| `UNAUTHORIZED` | 401 | no |
| `FORBIDDEN` | 403 | no |
| `TRAIN_NOT_FOUND`, `STATION_NOT_FOUND` | 404 | no |
| `RESOURCE_EXPIRED` (share link expired/revoked) | 410 | no |
| `RATE_LIMITED` | 429 (+`Retry-After`) | yes |
| `PROVIDER_UNAVAILABLE` | 502/503 | yes |
| `STALE_DATA` (only when no usable cached value exists) | 200 with `freshness.state=STALE` is preferred; 503 otherwise | yes |
| `INTERNAL_SERVER_ERROR` | 500 | maybe |

### 8.3 Endpoint catalogue

| Method | Path | Auth | Release | Server cache | Rate limit | Purpose |
|---|---|---|---|---|---|---|
| GET | `/trains/search?q=` | anon | MVP | 15–60 min | 30/min | Search by name/number |
| GET | `/trains/:trainId` | anon | MVP | 1–24 h | 60/min | Identity + route metadata |
| GET | `/trains/:trainId/status` | anon | MVP | 15–30 s | 60/min | Live status/position |
| GET | `/trains/:trainId/route` | anon | MVP | 24 h–7 d | 60/min | Stations + geometry |
| GET | `/trains/:trainId/upcoming-stations` | anon | MVP | 30–60 s | 60/min | ETAs |
| GET | `/trains/:trainId/timeline` | anon | MVP | 30–60 s | 60/min | Full station timeline/history (FR-021/022) **[ASSUMPTION addition]** |
| GET | `/trains/:trainId/analytics` | anon | MVP (distance, timeline) / 1.2 (trend) | 30–120 s | 60/min | Journey analytics |
| GET | `/trains/:trainId/elevation` | anon | 1.1 | 7–30 d | 60/min | Elevation profile |
| GET | `/stations/:stationCode` | anon | MVP | 24 h | 60/min | Station drawer data **[ASSUMPTION addition]** |
| GET | `/weather/station/:stationCode?at=` | anon | 1.1 | 5–15 min current, 30–60 min forecast | 30/min | Current or forecast at ETA (`at` optional, ISO) |
| GET | `/weather/route/:trainId` | anon | 1.2 | 30–60 min | 30/min | Sampled rain along remaining route |
| GET | `/geo/nearby?trainId=&category=&limit=&cursor=` | anon | 1.1 | 7–30 d | 20/min | Nearby places |
| GET | `/users/me/favourites` | user | MVP | none | 60/min | List |
| POST | `/users/me/favourites` | user | MVP | – | 60/min | Add (`{ "trainId" }`) |
| DELETE | `/users/me/favourites/:trainId` | user | MVP | – | 60/min | Remove |
| GET | `/users/me/recent-searches` | user | MVP | none | 60/min | List |
| POST | `/users/me/recent-searches` | user | MVP | – | 60/min | Add/bump (`{ "trainId" }`) |
| DELETE | `/users/me/recent-searches` | user | MVP | – | 60/min | Clear |
| PATCH | `/users/me/preferences` | user | MVP (optional) | – | 30/min | Persist preferences **[ASSUMPTION]** |
| DELETE | `/users/me` | user | MVP | – | 5/hour | Account deletion (PRD §11.8) **[ASSUMPTION endpoint]** |
| POST | `/shares` | user | MVP | – | 10/hour | Create share link |
| GET | `/shares/:token` | anon | MVP | ≤15 s | 60/min per IP | Public read-only journey |
| DELETE | `/shares/:token` | user (owner) | MVP | – | 30/min | Revoke (hash lookup + owner check) |
| GET | `/users/me/shares` | user | MVP | none | 60/min | List own links **[ASSUMPTION addition]** |
| DELETE | `/users/me/shares/:shareId` | user | MVP | – | 30/min | Revoke by id **[ASSUMPTION addition]** (raw tokens are not retrievable after creation) |
| GET | `/health` | anon | MVP | none | – | Liveness (DB + Redis ping) |

### 8.4 Contracts

**Search** `GET /trains/search?q=raj` — `q`: trimmed, 1–50 chars, `[A-Za-z0-9 .&'-]`. Numeric `q` → prefix match on `train_number`; text → trigram/ILIKE on `train_name_normalized`. Max 10 results, ordered by exact-number match, prefix, similarity. Response per PRD §7.1 (`trainId, trainNumber, trainName, origin{code,name}, destination{code,name}`).

**Status** `GET /trains/:trainId/status` — extends PRD §7.3 (illustrative values):
```json
{
  "success": true,
  "data": {
    "trainId": "uuid",
    "runDate": "2026-11-29",
    "runningStatus": "DELAYED",
    "delayMinutes": 18,
    "currentStation": { "code": "XYZ", "name": "Current Station", "state": "DEPARTED" },
    "nextStation": { "code": "ABC", "name": "Next Station", "scheduledArrival": "…", "eta": "…", "etaSource": "PROVIDER" },
    "position": {
      "latitude": 17.0, "longitude": 82.0, "heading": 90,
      "source": "GPS",
      "observedAt": "2026-11-29T10:20:00+05:30",
      "accuracyMeters": null,
      "anomaly": false
    },
    "dataOrigin": "LIVE_PROVIDER",
    "dataUpdatedAt": "2026-11-29T10:20:00+05:30",
    "freshness": { "state": "FRESH", "ageSeconds": 42, "thresholdSeconds": 300 }
  },
  "meta": { "requestId": "…", "cache": "HIT" }
}
```
Enums: `runningStatus` = `ON_TIME | DELAYED | APPROACHING | AT_STATION | DEPARTED | COMPLETED | UNKNOWN` [PRD FR-003]; `position.source` = `GPS | STATION_INFERRED | TIMETABLE_INFERRED` [PRD FR-002 requires the distinction; replaces PRD example `"provider"`]; `dataOrigin` = `LIVE_PROVIDER | MOCK`; `position` is `null` when no position exists (never fabricated).

**Upcoming stations** — per PRD §7.5; `status ∈ UPCOMING | APPROACHING | AT_STATION | DEPARTED | SKIPPED`; `estimatedArrival` is `null` (not computed) when the provider gives none.

**Timeline** `GET /trains/:trainId/timeline?cursor=&limit=50` — ordered stations: `{ sequence, stationCode, stationName, distanceFromOriginKm, scheduledArrival, actualArrival, estimatedArrival, scheduledDeparture, actualDeparture, estimatedDeparture, delayMinutes, status, timestampKind: "ACTUAL"|"ESTIMATED"|"SCHEDULED" }`.

**Analytics** (illustrative):
```json
{
  "success": true,
  "data": {
    "trainId": "uuid",
    "progress": {
      "percent": 42.6, "method": "ROUTE_SNAP", "approximate": false,
      "totalDistanceKm": 1250, "travelledKm": 532.5, "remainingKm": 717.5,
      "stationsCompleted": 12, "stationsRemaining": 16,
      "elapsedMinutes": 410, "estimatedRemainingMinutes": 540
    },
    "delay": {
      "currentMinutes": 18, "scheduledArrival": "…", "estimatedArrival": "…",
      "trend": "IMPROVING", "observationCount": 6,
      "series": [ { "observedAt": "…", "delayMinutes": 25 } ]
    },
    "elevation": { "highestMeters": 850, "atDistanceKm": 310.2, "nearStation": { "code": "…", "name": "…" }, "approximate": false },
    "routeSummary": { "origin": "…", "destination": "…", "totalStations": 28, "majorStations": ["…"], "text": "…" },
    "freshness": { "progress": { "state": "FRESH", "ageSeconds": 40 }, "delay": { "state": "FRESH", "ageSeconds": 40 }, "elevation": { "state": "FRESH", "ageSeconds": 86400 } }
  }
}
```
`progress.method ∈ ROUTE_SNAP | STATION_BASED | PROVIDER | UNAVAILABLE`; `delay.trend ∈ IMPROVING | WORSENING | STABLE | INSUFFICIENT_DATA`. Any section the data cannot support is `null` with a reason, not a guess.

**Elevation**, **Weather**, **Geo** — per PRD §7.7–7.9; geo `category` query values are plural (`RIVERS…`), response `category` values singular (`RIVER…`) [PRD]; each place adds `source` (FR-030) and the response adds `nextCursor`.

**Shares**
- `POST /shares` body `{ "trainId": "uuid", "expiresInHours": 24 }` (default 24, max 168 [ASSUMPTION]) → `{ "shareId", "url": "https://…/share/<rawToken>", "token": "<rawToken>", "expiresAt" }`. Raw token is returned **once**.
- `GET /shares/:token` → hash lookup; checks `revoked_at IS NULL AND expires_at > now()`; returns `{ train identity, route summary + geometry, status payload, freshness, shareExpiresAt }` — **no user fields**. Expired/revoked → `410 RESOURCE_EXPIRED`; unknown → `404` (same body shape, no oracle for valid-but-expired vs. never-existed beyond what the UI needs).

**Favourites / Recents** — bodies `{ "trainId": "uuid" }`; `GET favourites` returns identity + latest cached status (from cache only — never triggers a fan-out of provider calls; stale/unknown allowed) + `lastUpdated`.

---

## 9. Authentication and Authorization Flow

### 9.1 Principles [PRD §11.1–11.2]
- Tracking, search, map, analytics, companion and **viewing** a share link need **no login**.
- Login is required for: cloud-synced favourites, account-based recents, preferences, **creating/managing share links** [ASSUMPTION: FR-008 says "users can share"; §11.1 lists share-link management as authenticated, so anonymous users are prompted to sign in].
- Roles: `anonymous`, `authenticated`, `administrator`. MVP has **no admin UI or admin endpoints**; admin access is via Supabase dashboard only. The role exists as a Supabase `app_metadata.role` claim for future use.

### 9.2 Session flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js (middleware + API)
  participant S as Supabase Auth
  participant D as PostgreSQL

  B->>S: Sign in (magic link, OTP or Google OAuth)
  S-->>B: Redirect to /auth/callback with code
  B->>N: GET /auth/callback?code=...
  N->>S: Exchange code for session
  S-->>N: Access + refresh tokens
  N-->>B: Set HttpOnly secure session cookies
  Note over N,D: DB trigger created the users row on first signup
  B->>N: GET /api/v1/users/me/favourites (cookie)
  N->>S: Verify JWT (getUser)
  S-->>N: user id
  N->>D: SELECT ... WHERE user_id = verified id
  D-->>N: rows
  N-->>B: 200 success envelope
```

- Middleware refreshes the session cookie on navigation (`@supabase/ssr`). It does **not** block any page route.
- `requireUser()` in route handlers verifies the token **with Supabase (`getUser`)**, not by trusting unverified cookie contents.
- On first login, the client offers a one-time **merge** of local favourites/recents into the account (POST each; duplicates ignored by UNIQUE constraints) and then clears the local copies [ASSUMPTION].

### 9.3 Authorization matrix

| Resource | Anonymous | Authenticated (owner) | Other users |
|---|---|---|---|
| Search/status/route/analytics/weather/geo | read | read | read |
| Favourites, recents | local only | CRUD own | none |
| Share link create/list/revoke | none | own | none |
| Share link view | read via valid token | read | read via valid token |
| Account deletion | none | own | none |

Ownership check pattern: every user-scoped repository method takes `userId` and includes it in the `WHERE` clause (`DELETE … WHERE id = $1 AND user_id = $2`).

---

## 10. AI Architecture and AI Processing Workflow

**Not applicable to the MVP.** The PRD contains no LLM/ML feature and lists "AI-based delay prediction without validated historical data" as a non-goal. **Do not add AI features.**

The "intelligence" in the product is **deterministic and auditable**:

| PRD item | Implementation |
|---|---|
| Delay trend (FR-018) | Rule-based over `run_status_snapshots`: requires ≥ 3 observations spanning ≥ 15 min [ASSUMPTION]; delta ≥ 3 min down → `IMPROVING`, up → `WORSENING`, otherwise `STABLE`; fewer → `INSUFFICIENT_DATA`. Never inferred from a single observation. |
| Route summary (FR-024) | Template string built from verified fields (origin, destination, station count, distance, major stations, progress, highlights). No generative text. |
| Rain-risk highlight (FR-029) | Threshold on provider rain probability (≥ 60 % [ASSUMPTION], config). |

**FUTURE:** ML delay prediction becomes eligible only after enough validated `run_status_snapshots` history exists; it would be a separate module behind a service interface.

---

## 11. Third-Party Integrations

| Integration | Interface | Purpose | Candidate sources [ASSUMPTION — licensing must be verified before use] | Failure behavior |
|---|---|---|---|---|
| Railway data | `RailwayProvider` | Search, status, schedule, route | **Not selected [PRD blocker].** `MockRailwayProvider` for dev/demo. | Serve last known + `STALE`; never fabricate. |
| Route geometry | `MapProvider.getRouteGeometry` | Verified railway LineString | OpenStreetMap-derived railway data (ODbL, needs attribution) or licensed vendor | Fall back to station-to-station polyline, `geometry_quality = STATION_ONLY`, UI labels it "approximate route". |
| Elevation | `MapProvider.getElevationData` | Profile samples | DEM-based elevation API or terrain tiles | Hide chart, show "elevation unavailable" (1.1). |
| Weather | `WeatherProvider` | Current + forecast | A forecast API whose terms allow commercial use | Show cached forecast with its timestamp, else empty state. |
| Places | `GeoProvider.getNearbyPlaces` | Rivers, lakes, mountains, ghats, bridges, tunnels, monuments, attractions, cities, districts | OSM/Overpass, Wikidata, or a POI vendor | Empty state "No travel information is available for this route yet." |
| Map tiles | MapLibre style URL | Basemap (light/dark) | Any vector tile vendor | `MapErrorFallback`. |
| Supabase | SDK | Auth, DB | – | Auth failure ⇒ app still works anonymously. |
| Sentry | SDK | Errors, performance | – | Fire-and-forget. |

### 11.1 Provider contract (internal)

```ts
// src/server/providers/railway/railway-provider.ts
export interface RailwayProvider {
  searchTrains(query: string, signal?: AbortSignal): Promise<NormalizedTrain[]>;
  getTrainStatus(trainNumber: string, runDate: string, signal?: AbortSignal): Promise<NormalizedStatus>;
  getStationSchedule(stationCode: string, signal?: AbortSignal): Promise<NormalizedStationSchedule>;
  getTrainRoute(trainNumber: string, signal?: AbortSignal): Promise<NormalizedRoute>;
}
// Weather: getCurrentWeather(lat, lon), getForecast(lat, lon, at)
// Map:     getRouteGeometry(routeInput), getElevationData(points)
// Geo:     getNearbyPlaces(corridorGeoJSON, categories)
```

Rules: adapters validate vendor payloads with Zod, **normalize** (codes uppercase, ISO timestamps with timezone, units SI/km), tag `source`, attach `dataOrigin`, apply timeouts (8 s) + bounded retry (≤ 2, exponential backoff + jitter, honor `Retry-After`), and write a `provider_logs` row. Provider selection is by env (`RAILWAY_PROVIDER=mock|<vendor>`), resolved in one factory.

---

## 12. Data Flow Diagrams

### 12.1 Live status refresh (cache-aside + single-flight)

```mermaid
sequenceDiagram
  participant C as Client (TanStack Query)
  participant A as GET /trains/:id/status
  participant L as LiveTrackingService
  participant R as Redis
  participant P as RailwayProvider
  participant D as PostgreSQL

  C->>A: poll every 30-60 s
  A->>A: Zod validate + rate limit
  A->>R: ZADD tracked:trains (mark as tracked)
  A->>L: getStatus(trainId)
  L->>R: GET status:{trainId}
  alt fresh cache hit
    R-->>L: cached status
  else miss or expired
    L->>R: SET lock:status:{trainId} NX PX 10000
    alt lock acquired
      L->>P: getTrainStatus()
      P-->>L: normalized status
      L->>L: validate coordinates + plausibility, compute freshness
      L->>D: append position, snapshot, upsert events (actuals write-once)
      L->>R: SET status:{trainId} TTL 15-30 s (+ stale copy)
    else lock held by another request
      L->>R: GET stale copy
      R-->>L: stale status with age
    end
  end
  L-->>A: status DTO + freshness
  A-->>C: success envelope
  Note over C: On error keep last data, show timestamp, back off
```

### 12.2 Search
`Client (debounce, abort) → GET /trains/search → Redis (query cache) → on miss: Postgres (trigram/prefix) → if train DB empty/unsynced: RailwayProvider.searchTrains → upsert into trains/stations → cache 15–60 min → results`. Selecting a result → `POST /users/me/recent-searches` (authed) or localStorage (anon) → navigate to `/train/:trainId`.

### 12.3 Share link

```mermaid
sequenceDiagram
  participant O as Owner (authed)
  participant API as /api/v1/shares
  participant DB as share_links
  participant V as Viewer (anonymous)
  participant PG as /share/[token] page

  O->>API: POST /shares {trainId, expiresInHours}
  API->>API: token = 32 random bytes (base64url), hash = SHA-256
  API->>DB: INSERT token_hash, expires_at
  API-->>O: url + raw token (shown once)
  V->>PG: open /share/<token>
  PG->>DB: lookup by SHA-256(token), check not revoked/expired
  PG->>PG: LiveTrackingService.getStatus (same cache path)
  PG-->>V: train identity, route, status, last updated (no user info)
  O->>API: DELETE /users/me/shares/:shareId
  API->>DB: SET revoked_at = now()
  V->>PG: refresh
  PG-->>V: "This shared journey is no longer available"
```

### 12.4 Travel Companion (weather + geo)
`Client → /weather/station/:code?at=<ETA>` → Redis → WeatherProvider (nearest forecast hour to `at`; response states `forecastAt` vs requested time) → `weather_cache` upsert (last known) → DTO. Route rain: `/weather/route/:trainId` samples remaining route, fans out to ≤ 12 forecast calls with a concurrency limit, caches the assembled result 30–60 min. Geo: `/geo/nearby` reads `route_places ⨝ geographical_places`; on first request for a route, `GeoDiscoveryService` queries the provider for a route corridor, upserts places, computes `ST_Distance` to the route, fills `route_places`, caches 7–30 days.

---

## 13. Core Feature Implementation Architecture

### 13.1 Live tracking (FR-001 – FR-008)
- **Search (FR-001):** normalization = trim, collapse whitespace, lowercase; reject empty/overlong; numeric-only input is treated as a train-number prefix, never as free text. Keyboard navigation via shadcn `Command`-style combobox (ARIA `combobox/listbox`).
- **Position (FR-002):** server validates (a) coordinates numerically valid and within India bounds, (b) implied speed vs. the previous accepted position ≤ `MAX_PLAUSIBLE_SPEED_KMH` (default 200 [ASSUMPTION]). A failing point is **not** applied; the last good position is kept, `position.anomaly = true` is returned, and an error is logged to Sentry/`provider_logs`. If the provider has no GPS but gives a station event, position = that station with `source = STATION_INFERRED`; if only timetable remains, `TIMETABLE_INFERRED` and the UI labels it "Estimated from timetable".
- **Freshness:** `getDataFreshness(observedAt, now, threshold)` → `FRESH | STALE`; shown as `LastUpdatedLabel` + stale banner.
- **Status (FR-003):** provider status mapped to the PRD enum; anything unmapped → `UNKNOWN`. Delay = provider delay; `ON_TIME` only when the provider explicitly reports 0 delay.
- **ETA (FR-004):** from provider estimates only. If absent: `estimatedArrival = null`, UI shows "ETA unavailable" — **no constant-speed extrapolation**.
- **Distance & progress (FR-005/006, FR-017):** see §13.4.
- **Refresh (FR-007):** §5.5 + §12.1. Background-tab slowdown via `document.visibilityState`; provider quota protected by single-flight + TTL.
- **Share (FR-008):** §12.3.

### 13.2 Immersive map (FR-009 – FR-016)
- **Route split (FR-010):** `completed = geometry[0 → snappedPoint]`, `remaining = geometry[snappedPoint → end]`, computed server-side with Turf `nearestPointOnLine` + `lineSlice` and returned (or computed client-side from geometry + position when payload size matters). If `geometry_quality = STATION_ONLY`, draw a straight station-to-station polyline labelled approximate (**never** an invented railway path).
- **Snapping tolerance:** if the GPS point is farther than `ROUTE_SNAP_MAX_KM` (default 5 [ASSUMPTION]) from the route, display the raw point, skip snapping, and fall back to station-based progress.
- **Marker (FR-011):** rAF tween, heading rotation when available, confidence ring when `accuracyMeters` present, anomalies suppressed.
- **Follow mode (FR-013):** Zustand `followMode: boolean`; map `dragstart`/`rotatestart` → `false`; "Resume" button sets `true` and calls `easeTo`.
- **Zoom/rotate/pitch (FR-014):** MapLibre controls + custom `MapControls` (zoom ±, follow, recenter, compass reset, fullscreen); pitch disabled when `WebGL`/device unsupported.
- **Glow (FR-015):** static wider blurred line layer under the accent line; optional slow opacity animation only when motion allowed; no per-frame GPU layers.
- **Transitions (FR-016):** route "draw" via `line-gradient`/progressive `setData` on first load only; fullscreen via CSS transition + `map.resize()`.
- **Fullscreen (FR-009):** selected train context lives in Zustand + URL, so entering/leaving keeps it.

### 13.3 Station highlight (FR-012)
Current station from status; nearby stations = ±2 sequence neighbours; click/tap opens the **Station information drawer** (`GET /stations/:code` + timeline row).

### 13.4 Distance, progress and completion (FR-005, FR-006, FR-017, FR-023)

```
travelledKm:
  1. ROUTE_SNAP   — snap position to geometry, distance along line (Turf), scaled to rail km using
                    total_distance_km / geometry_length_km
  2. STATION_BASED — distance_from_origin_km of last departed station (+ 0 if unknown), marked approximate
  3. PROVIDER     — provider-supplied distance covered, if present
  4. UNAVAILABLE  — percent = null
percent = clamp(travelledKm / totalKm * 100, 0, 100)
```
- `totalKm` priority: provider/stored `distance_from_origin_km` of last station → `railway_routes.total_distance_km` → geometry length. If two sources differ by > 5 % [ASSUMPTION], flag `approximate: true` and log.
- Unit-tested pure functions: `calculateJourneyProgress`, `calculateRemainingDistance`, `calculateRouteDistance`.
- `elapsedMinutes` = now − actual origin departure (from `journey_events`); `estimatedRemainingMinutes` = provider destination ETA − now (null if unavailable).
- Metric cards (FR-023) are pure presentational `MetricCard`s fed by `/analytics`; counter animation respects reduced motion.

### 13.5 Delay analysis (FR-018) — 1.2
Series from `run_status_snapshots`; chart = Recharts line (delay minutes vs time); trend per §10. Snapshots are written only on change (or ≥ every 10 min) to bound volume.

### 13.6 Elevation (FR-019/020) — 1.1
`RailwayRouteService` samples the simplified geometry at an adaptive step (≤ 500 points), requests elevations from `MapProvider.getElevationData` in batches, stores `railway_routes.elevation_profile`. Highest point = max sample; "approximate" when > 10 % of samples are missing [ASSUMPTION]; nearest station within 10 km added as reference. The chart overlays the train marker at `travelledKm`.

### 13.7 Timeline and history (FR-021/022)
`/timeline` merges `train_stations` (schedule resolved for `run_date`), `journey_events` (actual/estimated) and snapshot data. Each row exposes `timestampKind` so the UI badges **Actual** vs **Estimated**. Long lists use windowed rendering (`@tanstack/react-virtual`) and cursor pagination.

### 13.8 Travel Companion (FR-026 – FR-033) — 1.1/1.2
- **Weather cards:** current station (current obs), next station (forecast at ETA), destination (forecast at ETA; if beyond horizon, nearest forecast and its time is displayed). Cards state "Current" vs "Forecast" and timestamps (FR-026/027/028).
- **Rain along route (FR-029, 1.2):** sample every ~50 km of remaining route (≤ 12 points [ASSUMPTION]); forecast time per sample = linear interpolation between the **provider ETAs** of neighbouring stations (not constant-speed); flag samples ≥ threshold; UI says "sampled forecast points", never "continuous".
- **Geo discovery (FR-030/031/032):** categories per §8; results grouped by `segment_index`, show name, category, distance from route, description and **source**; "View on map" flies the map to the place. "Nearby" copy clarifies *near the route, not necessarily reachable from the station*.
- **Layout (FR-033):** 7 sections in PRD order; each section renders independently with its own skeleton/empty/error state, so one failure doesn't break the page.

### 13.9 Premium UX (FR-034 – FR-038)
Tokens from `design.md`; `ThemeProvider` (cookie + system); skeletons per §5.8; Framer variants centralised in `lib/motion.ts` with PRD durations (150/180/250/400–700/600–900 ms) and a `useReducedMotion` guard; mobile uses `MobileNavigation`, full-screen map, `BottomSheet`, compact summary, responsive Recharts containers.

### 13.10 Recents and favourites (FR-039/040)
- A `StorageAdapter` interface with two implementations: `LocalStorageAdapter` (anonymous) and `ApiAdapter` (authenticated). Hooks (`useFavourites`, `useRecentSearches`) pick one from auth state, so UI code is identical.
- Optimistic updates via TanStack Query `onMutate`/rollback → immediate feedback; toast on failure.
- Recents: dedupe by trainId (move to front), cap `RECENT_SEARCH_LIMIT` (default 10 local / 20 server [ASSUMPTION]), clear with confirmation dialog.
- Favourites page: each card shows the latest **cached** status with `lastUpdated`; statuses are fetched with the standard status endpoint under TanStack Query with a longer `staleTime` and a cap on concurrent fetches (e.g., 5) to protect quotas.

### 13.11 Home "Continue tracking"
Client-only: last opened `trainId`s (max 3) kept in `localStorage` [ASSUMPTION; PRD names the section but defines no source].

### 13.12 FR traceability matrix

| FR | Module | API / mechanism | Key UI | Release |
|---|---|---|---|---|
| 001 | Search | `GET /trains/search` | `TrainSearchInput`, `SearchDropdown`, `SearchResultCard` | MVP |
| 002 | Tracking | `GET …/status` | `JourneyMap`, `TrainMarker`, `LastUpdatedLabel` | MVP |
| 003 | Tracking | `GET …/status` | `RunningStatusBadge`, `DelayIndicator` | MVP |
| 004 | Tracking | `GET …/upcoming-stations` | `StationTimeline`, `NextStationCard` | MVP |
| 005, 006, 017 | Analytics | `GET …/analytics` (§13.4) | `JourneyProgressBar`, `DistanceCard` | MVP |
| 007 | Tracking | polling policy §5.5 | refresh button, stale banner | MVP |
| 008 | Share | `POST/GET/DELETE /shares` | `ShareJourneyModal`, `/share/[token]` | MVP |
| 009–016 | Map | route/status endpoints, MapLibre | `JourneyMap`, `MapControls`, `MapErrorFallback` | MVP (016 advanced animations 1.2) |
| 018 | Analytics | snapshots series | `DelayChart` | 1.2 |
| 019, 020 | Analytics | `GET …/elevation` | `ElevationChart` | 1.1 |
| 021, 022 | Analytics | `GET …/timeline` | `TravelTimeline`, `StationHistoryTable` | MVP |
| 023, 024, 025 | Analytics | `GET …/analytics` | `MetricCard`, `RouteSummaryCard`, `LastUpdatedLabel` | MVP |
| 026–028 | Weather | `GET /weather/station/:code?at=` | `WeatherCard`, `WeatherForecast` | 1.1 |
| 029 | Weather | `GET /weather/route/:trainId` | `RainAlongRoute` | 1.2 |
| 030–032 | Geo | `GET /geo/nearby` | `GeographicFeatureCard`, `AttractionCard`, `NearbyCityCard`, `PlaceDetailsDrawer` | 1.1 |
| 033 | Companion | – | `WeatherOverview` + sections | 1.1 |
| 034, 035 | UX | theme cookie + tokens | `ThemeProvider` | MVP |
| 036, 037 | UX | `lib/motion.ts`, skeletons | `Skeleton*` | MVP |
| 038 | UX | responsive layout | `MobileNavigation`, `BottomSheet` | MVP |
| 039 | Recents | `/users/me/recent-searches` or local | `RecentSearchList` | MVP |
| 040 | Favourites | `/users/me/favourites` or local | `FavouriteButton`, `FavouriteTrainCard` | MVP |

---

## 14. Folder and File Structure

Based on PRD §6.8, refined so server code is isolated (`server-only`) [ASSUMPTION]: PRD's `src/services` and `src/providers` live under `src/server/`.

```
railgaadi/
├── AGENTS.md  ARCHITECTURE.md  PRD.md  design.md  README.md  .env.example
├── prisma/
│   ├── schema.prisma
│   └── migrations/                 # incl. raw SQL for PostGIS, pg_trgm, RLS, triggers
├── public/ (icons, images, logos)
├── src/
│   ├── app/
│   │   ├── layout.tsx  page.tsx  globals.css
│   │   ├── search/  favourites/  recent/  settings/
│   │   ├── train/[trainId]/ (page, map/, analytics/, companion/)
│   │   ├── share/[token]/
│   │   ├── auth/callback/
│   │   └── api/v1/
│   │       ├── trains/ (search, [trainId]/{status,route,upcoming-stations,timeline,analytics,elevation})
│   │       ├── stations/[stationCode]/
│   │       ├── weather/ (station/[stationCode], route/[trainId])
│   │       ├── geo/nearby/
│   │       ├── users/me/ (favourites, recent-searches, shares, preferences)
│   │       ├── shares/ (route.ts, [token]/route.ts)
│   │       └── health/
│   ├── components/
│   │   ├── ui/                     # shadcn primitives (generated; minimal edits)
│   │   ├── layout/  search/  train/  map/  analytics/  weather/  journey/   # presentational, PRD §9
│   ├── features/
│   │   └── train-search/ live-tracking/ journey-map/ journey-analytics/ travel-companion/ favourites/ sharing/
│   │       (each: components/ hooks/ queries.ts store.ts index.ts)
│   ├── hooks/  stores/  schemas/  types/  utils/  constants/
│   ├── lib/                        # client-safe: api-client.ts, motion.ts, storage adapters, supabase browser client, env.client.ts
│   ├── server/                     # imports "server-only"
│   │   ├── modules/<module>/       # <module>.service.ts, .repository.ts, .mapper.ts (per §6.2)
│   │   ├── providers/ (railway/ weather/ map/ geo/ each with adapter, normalizer, mock, fixtures)
│   │   ├── lib/                    # cache, rate-limit, errors, envelope, auth, logger, retry, time
│   │   ├── db.ts                   # Prisma singleton
│   │   └── env.server.ts           # Zod-validated server env
│   └── middleware.ts               # Supabase session refresh, security headers
├── workers/tracking-worker/        # own package.json/tsconfig; imports shared server modules
└── tests/ (unit/ integration/ e2e/ fixtures/)
```

---

## 15. Security Architecture [PRD §11]

| Area | Measures |
|---|---|
| Transport | HTTPS only; HSTS; secure, HttpOnly, SameSite=Lax session cookies. |
| Secrets | Provider keys, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `REDIS_URL` are server-only. Browsers receive only restricted public values (Supabase anon key, map style URL/public token). Validated at boot by `env.server.ts` / `env.client.ts` (Zod). |
| Authn/Authz | §9; ownership in every user-scoped query; RLS enabled as defense-in-depth (§7.3). |
| Input | Zod on every param/query/body; length limits; sanitization of search text; request body size limit (e.g., 10 KB). Prisma/`Prisma.sql` parameters only — no string-built SQL. |
| Rate limiting | `rate-limiter-flexible` on Redis; keys = user id, else hashed IP. Limits per §8.3 (PRD §11.7), configurable; separate provider-level quotas tracked in Redis. |
| Share links | 256-bit random token, SHA-256 hash stored, expiry + revocation, `noindex`, `no-referrer`, no user data in payload, per-IP limit on public lookup, constant-shape 404/410. |
| Headers | CSP (self + tile vendor + Sentry + Supabase), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (no geolocation requested — PRD §11.8), frame-ancestors none. Same-origin API; CORS closed by default. |
| Privacy | Minimal user data (email, display name); account deletion removes `users` row (+ cascades) and the Supabase auth user via service-role call; clear-history actions; shared links expose no identity; provider data handling documented in README. |
| Data integrity | Coordinate/plausibility validation, immutable actuals, source/freshness tracking, `provider_logs` audit (PRD §11.9). |
| Dependencies | Lockfile committed, `pnpm audit` in CI, pinned versions; map/chart libs loaded only where used. |

---

## 16. Error Handling Strategy

1. **Typed errors:** services throw `AppError(code, message, { retryable, cause })`; one `handleRoute()` wrapper maps `AppError`/`ZodError`/unknown → envelope + HTTP status (§8.2) and logs with `requestId`; unknown errors go to Sentry.
2. **Provider errors:** retry (bounded) → fall back to cache (`STALE`) → else `PROVIDER_UNAVAILABLE`. Never retry indefinitely; honor `Retry-After`.
3. **Client:** TanStack Query error states; `ErrorState` with retry; last known data preserved; toast for mutations; React error boundaries per feature region.
4. **Degradation matrix**

| Failure | User sees | Still works |
|---|---|---|
| Railway provider down | Last known status + "Stale — last updated HH:MM" banner (or `UNKNOWN` + retry if none) | Search of cached trains, favourites, route, analytics from stored data |
| Map provider/WebGL fails | `MapErrorFallback` (identity, current/next station, progress, text route, Retry) | All non-map screens |
| Weather down | Cached forecast with timestamp, else empty state | Everything else |
| Geo/elevation down | Section empty state | Everything else |
| Redis down | Direct provider/DB path with in-process short TTL cache; rate limits fail-open with logging [ASSUMPTION] | Core tracking (higher provider load) |
| Auth down | Anonymous mode with local favourites/recents | Everything non-account |
| Offline | "You're offline" banner; last data shown | Cached UI |

5. **Empty-state copy** follows PRD (e.g., "No trains found. Try searching with a different train name or number.", "No travel information is available for this route yet.").

---

## 17. Performance and Scalability

### 17.1 Cache policy [PRD §7.14]

| Data | Redis TTL | Client `staleTime` | Notes |
|---|---|---|---|
| Train metadata / search | 15–60 min | 5 min | SWR |
| Train route / geometry | 24 h–7 d | 1 h | Immutable-ish |
| Live position/status | 15–30 s | 15 s | Single-flight lock |
| Station ETA | 30–60 s | 30 s | |
| Weather current / forecast | 5–15 / 30–60 min | 5 / 30 min | |
| Elevation / geo | 7–30 d | 1 d | Also persisted in DB |

Cache keys include all params: `status:{trainId}`, `route:{trainId}:{geomVersion}`, `wx:{lat2}:{lon2}:{kind}:{hour}`, `geo:{routeId}:{category}`, `search:{normalizedQuery}`.

### 17.2 Frontend
Code-split per feature (dashboard, tracking, map, analytics, companion bundles); map library dynamically imported only on map views; lazy-load charts and companion sections; `React.memo`/`useMemo` only for measured hot paths (chart data, marker props); virtualized lists; WebP/AVIF images, lazy attraction images; skeletons sized to prevent CLS; pause map rendering when the tab is hidden.

### 17.3 Map
Simplified geometry for the client (Turf `simplify`), full geometry in DB only; cluster places; cap visible markers; update sources via `setData`.

### 17.4 Targets [PRD §1.5/§10.10 — proposed, to be calibrated]
LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (p75); search < 500 ms (cached); tracking screen and map init < 3 s; API availability 99.5 % (MVP).

### 17.5 Scaling path (no premature infra)
1. MVP: Vercel + Supabase + one Redis + (optional) one worker.
2. Load grows: move all provider polling to the worker (viewers only read cache/DB) → provider calls become O(tracked trains), not O(viewers).
3. Then: read replicas / partition `train_positions`, Supabase Realtime or SSE for push, dedicated API service (NestJS) **only if** needed. Module boundaries (§6.2) make this extraction mechanical.

---

## 18. Deployment Architecture

```mermaid
flowchart LR
  DEV["Developer + AI agent"] -->|"git push"| GH["GitHub repo"]
  GH -->|"PR: lint, typecheck, test"| CI["GitHub Actions"]
  GH -->|"preview and production deploys"| VERCEL["Vercel - Next.js app"]
  GH -->|"worker image or build"| WORKER["Render or Railway - tracking worker"]
  VERCEL --> SB[("Supabase - Postgres, PostGIS, Auth")]
  VERCEL --> RD[("Managed Redis")]
  WORKER --> SB
  WORKER --> RD
  VERCEL --> EXT["Railway, weather, geo providers"]
  WORKER --> EXT
  VERCEL -.-> SENTRY["Sentry"]
  WORKER -.-> SENTRY
```

- **Environments:** `local` (Docker Postgres+PostGIS or Supabase CLI, local Redis, mock provider), `preview` (per-PR, staging Supabase project), `production` (separate credentials per PRD §11.6).
- **Migrations:** `prisma migrate deploy` from CI against `DIRECT_URL` before promoting production; additive and backward-compatible.
- **Regions:** Vercel function region near India; Supabase `ap-south-1` [ASSUMPTION].
- **Function limits:** provider calls use ≤ 8 s timeouts so Route Handlers finish inside the Vercel limit; long work belongs to the worker.
- **Observability:** Sentry (errors, traces), Vercel Speed Insights/Web Vitals, structured logs with `requestId`, `/api/v1/health`, alerts on provider failure rate and data staleness.
- **Release gating:** the MVP acceptance list in PRD §14 is the release checklist.

---

## 19. Environment Variables

Extends PRD §11.6. **Never prefix secrets with `NEXT_PUBLIC_`.** Provide `.env.example` with empty values only.

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | public | Absolute URL (share links, auth redirects) |
| `DATABASE_URL`, `DIRECT_URL` | server | Pooled runtime / direct migration connections |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | server | Server SDK; service role only for admin auth operations (account deletion). **Never in client or worker unless required.** |
| `SUPABASE_ANON_KEY` | server | Server-side auth client |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Browser auth (anon key is designed to be public; RLS protects data) **[ASSUMPTION: required because the PRD's non-prefixed names are not visible to the browser]** |
| `REDIS_URL` | server/worker | Cache, locks, rate limit, queues |
| `RAILWAY_PROVIDER` | server/worker | `mock` or vendor id (selects adapter) |
| `RAILWAY_PROVIDER_API_KEY`, `RAILWAY_PROVIDER_BASE_URL` | server/worker | Railway provider credentials |
| `WEATHER_PROVIDER_API_KEY` | server | Weather |
| `MAP_PROVIDER_TOKEN` | server | Geometry/elevation calls |
| `NEXT_PUBLIC_MAP_STYLE_URL_LIGHT`, `NEXT_PUBLIC_MAP_STYLE_URL_DARK` | public | Basemap styles; any embedded key must be domain-restricted |
| `GEO_PROVIDER_API_KEY` | server | Places |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | server / public / CI | Error monitoring, source maps |
| `FRESHNESS_STALE_THRESHOLD_SECONDS` | server | Default 300 |
| `STATUS_CACHE_TTL_SECONDS` | server | Default 20 |
| `TRACKING_POLL_INTERVAL_SECONDS` | worker | Default 45 |
| `TRACKED_TRAIN_TTL_MINUTES` | worker | Default 10 |
| `MAX_PLAUSIBLE_SPEED_KMH` | server | Default 200 |
| `ROUTE_SNAP_MAX_KM` | server | Default 5 |
| `RAIN_RISK_THRESHOLD_PERCENT` | server | Default 60 |
| `SHARE_DEFAULT_TTL_HOURS`, `SHARE_MAX_TTL_HOURS` | server | Defaults 24 / 168 |
| `NEXT_PUBLIC_RECENT_SEARCH_LIMIT` | public | Default 10 |
| `LOG_LEVEL` | server | `info` |

All defaults above are **[ASSUMPTION]** values meant to be calibrated against the chosen provider's SLA.

---

## 20. External Dependencies

**Runtime (npm):** `next`, `react`, `react-dom`, `typescript`, `tailwindcss`, shadcn/ui + Radix, `lucide-react`, `framer-motion`, `maplibre-gl`, `recharts`, `@tanstack/react-query`, `@tanstack/react-virtual`, `zustand`, `zod`, `@prisma/client`, `@supabase/supabase-js`, `@supabase/ssr`, `ioredis`, `bullmq`, `rate-limiter-flexible`, `@turf/*` (only needed modules), `date-fns` or `Intl` for IST formatting, `@sentry/nextjs`, `server-only`.
**Dev:** `prisma`, `vitest`, `@testing-library/react`, `msw`, `@playwright/test`, `@axe-core/playwright`, `eslint`, `prettier`, `tsx`.
Add nothing else without a recorded reason (see `AGENTS.md`).

**Services:** Supabase (Postgres, PostGIS, Auth), managed Redis, Vercel, Render/Railway, Sentry, plus the four **not-yet-selected** data vendors (railway, weather, geometry/elevation, POI) and a map tile vendor.

---

## 21. Development and Integration Workflow

### 21.1 Build order (PRD §16) mapped to releases

| Step | Phase (PRD §13) | Deliverable | Release |
|---|---|---|---|
| 1 | Phase 1 | Design tokens from `design.md`, app shell, responsive nav, DB schema + migrations, env validation, CI | MVP |
| 2 | Phase 2 (first) | **Provider layer + normalizers + mock provider + fixtures** (build before UI), train search | MVP |
| 3 | Phase 2 | Status/route/ETA APIs, persistence, freshness, tracking dashboard, polling, stale handling | MVP |
| 4 | Phase 3 | Map, route split, marker, follow mode, controls, fullscreen, fallback | MVP |
| 5 | Phase 4 (subset) | Progress/distance, timeline, station history, metric cards, route summary | MVP |
| 6 | Phase 6 | Auth, favourites, recents, share + share page, settings, theme persistence | MVP |
| 7 | Phase 7 | Redis hardening, worker, rate limits, monitoring, a11y + security review, tests, deployment | MVP |
| 8 | Phase 5 + rest of Phase 4 | Weather, elevation, geo discovery | 1.1 |
| 9 | – | Delay trend, rain along route, advanced animations | 1.2 |

[GAP] The PRD roadmap places weather/elevation in Phases 4–5 while §14 assigns them to 1.1/1.2. This document follows §14 (ship the reliable core first); phases 4–5 are split accordingly.

### 21.2 Per-feature integration loop
`FR read → Zod schema (src/schemas) → provider/normalizer (if new data) → repository → service → route handler → hook/query → presentational component → feature container → states (loading/empty/error/stale) → tests → a11y/mobile check`.
Vertical slices: a feature is done only when UI, API, DB and validation all work end-to-end (see `AGENTS.md` §21).

### 21.3 Contract discipline
`src/schemas` Zod schemas are the single source for request/response types (`z.infer`), imported by both route handlers and client hooks, so frontend and backend cannot drift. Provider fixtures + MSW keep provider swaps testable.

---

## 22. Consistency Check, Gaps and Open Decisions

### 22.1 Verification results

| Check | Result |
|---|---|
| All 40 FRs covered | ✅ via §13.12 matrix; every module (5) and screen/overlay (PRD §5.10) has an implementation path. |
| Non-functional (perf, security, a11y, reliability, privacy) | ✅ §15–17; a11y rules in `AGENTS.md` §11 (WCAG 2.2 AA, non-map alternative, reduced motion, live regions). |
| Stack consistent between files | ✅ Next.js/TS, Tailwind, shadcn/ui, MapLibre, Prisma, Supabase, Redis/BullMQ, TanStack Query + Zustand, Zod, Sentry, Vercel + worker host. |
| DB supports features | ✅ after additions: `train_runs`, `run_status_snapshots`, `route_places`, `provider_logs`, schedule time/offset columns. |
| API ↔ architecture | ✅ every endpoint maps to a module; additions flagged `[ASSUMPTION addition]`. |
| AI-agent instructions ↔ architecture | ✅ `AGENTS.md` references this file for structure and adds no conflicting rules. |

### 22.2 PRD inconsistencies and how they were resolved

1. **Recurring schedule stored as `TIMESTAMP`** → time-of-day + day offset + `train_runs.run_date`.
2. **History not tied to a journey** (positions/events keyed only by `train_id`) → `run_id` added.
3. **Delay-over-time has no table** → `run_status_snapshots`.
4. **`railway_routes` appears in the ER diagram but has no table spec** → specified (§7.2).
5. **ER diagram omits `weather_cache`, `geographical_places`** → added; `route_places` added for "distance from route / group by segment".
6. **Position `source: "provider"` in the example** vs FR-002's GPS/inferred distinction → enum `GPS | STATION_INFERRED | TIMETABLE_INFERRED` + `dataOrigin`.
7. **Missing endpoints** for station drawer, full timeline, listing/revoking own shares (raw token not retrievable), account deletion (PRD §11.8), preferences → added, flagged.
8. **`DELETE /shares/:token`** cannot be driven from a UI list because only a hash is stored → owner revoke-by-id added; token revoke kept.
9. **Roadmap vs MVP table** disagree on weather/elevation timing → follows §14.
10. **Env names** `SUPABASE_URL/ANON_KEY` are invisible to the browser → `NEXT_PUBLIC_` variants added for the (public-by-design) anon key.
11. **Anonymous sharing** ambiguous (FR-008 vs §11.1) → share creation requires login.
12. **Backend choice** "Next.js API / NestJS" and **ORM** "Prisma or Drizzle", **Maps** "Mapbox or MapLibre" → Next.js Route Handlers, Prisma, MapLibre.

### 22.3 Missing information / unresolved decisions (need the developer)

| # | Open item | Impact | Interim approach |
|---|---|---|---|
| 1 | **Railway data provider not chosen** (licensing, storage/redistribution terms, quota, update frequency, GPS availability) | Blocks truthful live tracking; defines polling interval, TTLs, share-page behavior | `MockRailwayProvider` with visible "Demo data" label |
| 2 | **`design.md` is referenced by the PRD (§5.13) but was not provided** | Tokens/components/breakpoints cannot be finalized | Use semantic token names; apply real values when file is supplied |
| 3 | Route geometry source (licensed vs OSM-derived) and attribution requirements | Map accuracy, `geometry_quality` | Station-only fallback |
| 4 | Weather, elevation, POI vendors and commercial licensing | 1.1 scope | Interfaces + mocks |
| 5 | Map tile vendor / style design (light + dark) | Map rendering | Any MapLibre-compatible style |
| 6 | Auth methods (magic link vs OTP vs Google) | Auth UX | Email magic link + Google |
| 7 | Public train URL form (UUID vs train number) | SEO/shareability | UUID; optional number redirect later |
| 8 | Train catalogue source: pre-seeded dataset vs on-demand provider sync | Search latency/coverage | On-demand sync with DB persistence |
| 9 | Stale threshold and polling interval values | Freshness UX/quota | Defaults in §19 |
| 10 | Share link default/max expiry; share-page poll rate | UX/quota | 24 h / 7 d |
| 11 | Admin role scope | Security surface | None in MVP |
| 12 | Data retention periods (positions 30 d, logs 14 d) and legal/privacy policy text | Compliance | Defaults in §7.2 |
| 13 | Languages/localization (India market; PRD silent) | UI structure | English only, strings centralised for future i18n |
