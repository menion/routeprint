# Routeprint — architecture

A transparent travel-footprint calculator whose every number traces back to a cited source,
starting with flights and built to grow into rail, road and a map-based trip planner.

Status: in use, site online since 2026-12-29. Owner: Menion. Background:
[flight-footprint-landscape.md](flight-footprint-landscape.md). UX: [design.md](design.md).

## Principles

| Principle | Consequence for the architecture |
|---|---|
| Every number is traceable | The engine returns a calculation trace (each step, value, unit, source id), not just a total. |
| Methodology is data, not code | Factors live in versioned, cited parameter files; code only applies them. |
| Assumptions are visible and switchable | Contested choices (non-CO2 multiplier, distance correction, allocation) are named parameters with alternative values, each cited. |
| Reproducible | A result URL pins the methodology and data versions. Every engine behaviour that changes an output belongs to the methodology version, so the same input and versions always give the same output. |
| No commercial bias | No offsets, no affiliate links, no tracking that sells data. Any funding comes from individuals only, through Ko-fi; no company sponsorship. |
| Private and cheap to run | Calculation runs client-side; v1 needs no backend and no accounts. |
| Mode-agnostic core | A trip is a list of legs; a leg has a mode. Flight is the first mode, not the only one. |

## System overview

```
                  +--------------------------------------------+
                  |                  Web app                   |
                  |  trip input · map · result · explain view  |
                  +----------------------+---------------------+
                                         |
                                         v
+----------------+   loads   +-----------------------+   uses   +------------------------+
| Methodology    |---------->|   Calculation engine  |<---------| Reference data         |
| (versioned,    |           |   pure, deterministic |          | airports, aircraft,    |
|  cited params) |           |   result + trace      |          | fuel-burn tables,      |
+----------------+           +-----------+-----------+          | distance factors       |
                                         ^                      +------------------------+
                         later phases    |  distance + geometry per leg
                     +-------------------+-------------------+
                     |                                       |
            +-----------------+                     +-----------------+
            | Transit router  |                     | Road router     |
            | (rail, bus)     |                     | (car)           |
            +-----------------+                     +-----------------+
```

## Components

### 1. Methodology (versioned parameters + bibliography)

- `methodology/<version>/` holds parameter files (YAML): `flight.yaml` for the calculation,
  `context.yaml` for the reference points a result is compared with. The site build turns them into
  one JSON file per version, `/data/methodology/<version>.json`.
- Every parameter has: id, value, unit, source id, optional page/table reference, optional
  alternatives (`{ value, label, source }`), and a one-line rationale.
- `sources/bibliography.json` is the bibliography (CSL-JSON): one entry per paper, dataset or
  regulation. A test checks that every source id used has an entry. What each entry is used for
  and its license are in `content/<locale>/sources.yaml`; a test checks that both lists match.
- Versioned (`2026.1`, `2026.2`). Any value change is a new version with a changelog entry; a
  version that was never published is a draft and can still change in place. `2026.1` is published
  (2026-12-29) and fixed. Old versions stay loadable so shared links remain reproducible.

Initial flight parameters (v1):

| Parameter | Default | Alternatives | Source |
|---|---|---|---|
| Fuel → CO2 (TTW) | 3.1894 kg/kg | — | ISO 14083 LHV × CORSIA carbon intensity (as used by TIM) |
| Fuel → CO2e (WTT) | 0.6465 kg/kg | — | CORSIA LCA (as used by TIM) |
| Great-circle distance | haversine, mean Earth radius 6,371.0088 km | — | IUGG mean radius; formula pinned per methodology version |
| Distance correction | route/country factor, else 1.052 | great-circle (1.0) | Teoh et al., ADS-B flight tracks (Zenodo record 8369564) |
| Non-CO2 multiplier | **1.7** | 1.0 (CO2 only: excludes non-CO2), 3.0 (high) | 1.7: UK Government. 3.0: Lee et al. 2021, net aviation ERF ÷ CO2 ERF (100.9 / 34.3 ≈ 2.9). Teoh et al. 2024 argues for lower contrail values |
| Default aircraft per distance band | Airbus A320 (ceo) below 3,700 km flown (end of its simulated range); Boeing 737-800 from 3,700 to 4,500 km; Boeing 787-9 from 4,500 km | other candidates: A320neo; A330-300, B777-300ER, A350-900 | Own choice, calibrated against Google TIM (A9); all candidates are covered by the Poll–Schumann model in pycontrails |
| Seats per aircraft and cabin | wide-bodies and 737 MAX 8: the manufacturer's published layout, e.g. B787-9 262 economy / 28 business; other narrow-bodies: 176–180 seats, 12 of them business (assumption) | — | Airbus Aircraft Characteristics (A330 2-4-1, A350 2-4-0) and Boeing Airplane Characteristics for Airport Planning (787 rev Q p. 2-11, 777 rev G p. 2-12, 737 MAX rev K p. 2-18); narrow-body totals: median in pycontrails; the 12 business seats are our assumption, the front-cabin count in the mixed layouts Airbus (A320) and Boeing (737-800, 737 MAX 8) publish for smaller totals. Seat counts cited as facts, no drawings or tables copied |
| Cabin class weights | seat-area ratio per cabin class: narrow-body 1 / 1 / 1.5 / 1.5, wide-body 1 / 1.5 / 4 / 5 (economy / premium / business / first) | — | IATA RP 1726, as documented in the Google TIM README |
| Load factor | 83 % global default; published regional averages where available | — | Default in Google TIM 4.0.0; US T-100 2025 as a check: 79 % narrow-body, 83 % wide-body |
| Passenger share of fuel | passengers' part of the payload mass: narrow-body 0.995; wide-body 0.85 below 5,500 km great-circle, 0.77 from there | — | BTS T-100 Segment 2025 (US DOT), computed by `data-pipeline/cargo/` at 100 kg per passenger; long-haul 0.780 in 2019, 0.775 in 2024. US-touching flights only |

The non-CO2 default is provisional and will be revisited during the methodology work (see A6).

### 2. Calculation engine

- Pure library: `calculate(trip, methodology, referenceData) -> Result`, both inputs already
  loaded for the pinned versions. No I/O, no network, no UI.
- `Result` = totals per scope layer + `trace[]`. Layers are reported separately; in v1 only the
  non-CO2 assumption is switchable (`nonco2` in the URL):
  1. Fuel combustion (TTW CO2)
  2. Fuel production (WTT)
  3. Non-CO2 effects (contrails, NOx, H2O)
  4. Life cycle: aircraft manufacture, airport infrastructure, in-flight services, luggage
     (phase 2)
- Trip model: `Trip { legs: Leg[], passengers, cabin }`, `Leg { mode, from, to, aircraft? }`. A
  stop is always two legs. Flight legs carry an optional aircraft type; missing values fall back
  to documented defaults, and the fallback itself appears in the trace. A cabin the reference
  layout does not have is priced by its seat-area weight and flagged `notInLayout`. No airline
  input in v1: no open dataset makes the result depend on it.
- Flight fuel = LTO (take-off and landing, fixed per flight per aircraft type) + CCD (climb, cruise,
  descent, per distance band, interpolated), the same split as EEA Tier 3. Both are separate trace
  steps, so the short-flight effect is visible in the explain view. Outside the aircraft's table
  (below 125 NM or past its simulated range) the CCD value is extrapolated from the two nearest
  bands and the trace step is flagged `extrapolated`.
- Aircraft: an optional aircraft type per leg; without it, the documented default aircraft for the
  distance band. The choice is a trace step. Google TIM's like-for-like figure for the route (A3)
  is shown next to the result as an independent comparison, never used as input (section 4).
- Engine behaviour that affects outputs (distance formula, interpolation, fallback order,
  rounding) belongs to the methodology version: a change that alters any output ships as a new
  `m`, older versions keep their own code path, and CI holds exact expected outputs per retained
  version.
- Ranges: the engine evaluates low / default / high parameter sets in one pass so the UI can show
  a range without a second call.
- Runs in the browser; the same package can run server-side later (API, batch validation).

### 3. Reference data

| Dataset | Use | Licence |
|---|---|---|
| OurAirports | Airport coordinates, IATA codes, names; where it has a suburb, a small town or a name that is not English as the city, `data-pipeline/airports/served_cities.csv` has the English name of the city the airport serves, and further names for the search, such as "Salonique" (634 airports, reviewed against Wikidata or the airport's name) | Public domain |
| Wikidata | City names in the other languages, does not affect a result: titles of the Wikipedia articles, matched by English name and distance to the airport (`data-pipeline/airports/build_cities.py`). Not Wikidata's own labels, which contain errors ("Cuchillo amarillo" for Yellowknife in Spanish); only Brazilian Portuguese, which has no own Wikipedia, takes them first. Also the names of 305 regions and islands for the search: `data-pipeline/airports/regions.csv` lists official regions, mainly of large countries and popular destinations, by their code in OurAirports, and islands by their airports; areas without an agreed border, such as Patagonia, are left out | CC0 |
| Poll–Schumann aircraft performance model in [pycontrails](https://github.com/contrailcirrus/pycontrails) | Fuel burn per aircraft type and distance (LTO + CCD), simulated offline by `data-pipeline/fuel/` | Apache-2.0 (code and bundled coefficients); method papers without an open licence, cited only |
| Teoh et al. ADS-B distance statistics (Zenodo record 8369564, referenced by the Google TIM README) | Route/country distance correction; also the list of origin–destination pairs actually flown | CC BY 4.0 |
| Google TIM API emission figures | Typical per-class figure per route, model version 2, as comparison and CI cross-check (A3) | CC BY-SA 4.0 — share-alike for files built from them |
| Natural Earth 1:50m, release 5.1.2 | Coastlines, large lakes and borders on the map of a route; does not affect a result | Public domain |
| Aircraft type codes and families | Fallback rules (winglets, previous generation), "newer aircraft" what-if | TIM appendix / ICAO Doc 8643 |
| Seat layouts per aircraft type | Seats per cabin for the allocation step | Manufacturer publications (copyrighted): cite the seat counts only |
| Load factor and cargo share | Allocation step | BTS T-100: US government data; its data.gov record says CC0 but also "otherRestrictions" (to clarify before release) |

Each data file carries its sources' licence in `REUSE.toml`: route files CC BY-SA 4.0 (TIM figures)
together with CC BY 4.0 (distance statistics), `aircraft.json` Apache-2.0 with pycontrails
attribution, `airports.json` / `coords.json`, `cities/`, `regions/` and the map outlines public domain.

#### Data delivery: a read-only database baked into the deploy

All reference data is read-only and changes rarely, so v1 needs no database server. A build-time
pipeline turns raw datasets into validated, versioned static files served from the CDN:

```
raw datasets ──> data-pipeline/ (scripts: filter, join, validate) ──> web/public/data/<data-version>/
(OurAirports CSV, Wikidata,                                               coords.json
 pycontrails PS model,                                                    airports.json, cities/, regions/
 distance statistics,                                                     aircraft.json
 TIM API snapshots)                                                       routes/<IATA>.json
```

| File | Content | Size (gzip) | Loaded |
|---|---|---|---|
| `coords.json` | IATA code + lat/lon only | 46 KB | Eagerly on the planner: the first result needs it, also from a shared link |
| `airports.json` | Airports with IATA code and scheduled service: code, name, city, country, size rank, other names | 104 KB | Lazily, on first input focus (autocomplete), or at once when the form already has text; on the planner after the result, for the city names |
| `cities/<locale>.json` | IATA code + city name, only where it differs from the English one | 3–7 KB | With `airports.json`, on pages in that language; none in English |
| `regions/<locale>.json` | Airports of a region or island, its names in the page language and in English | 8–9 KB | With `airports.json` for the search, not for the city names alone |
| `aircraft.json` | Simulated fuel burn per type and distance band, seats | 1 KB | Eagerly on the planner, like `coords.json` |
| `routes/<IATA>.json` | Per origin airport: route distance factors, Google TIM per-class figures | a few KB each | On demand, one file per origin |

Sizes are measured on data version 2026.12, `routes/` is an estimate; the planner's data bytes are
part of the performance budget (design.md). My flights loads `coords.json`, `aircraft.json` and
`airports.json` (with the city names) when its list is not empty.

- **Distance is code, not data:** haversine with a fixed mean Earth radius, pinned in the
  methodology, runs client-side in microseconds. Only the correction factors are data.
- **Route list:** the pipeline queries the Google TIM Scope 3 method, pinned to model version 2, for
  the origin–destination pairs in the distance statistics, i.e. routes actually flown. Markets
  without a TIM figure simply have no comparison row.
- **Sharding** by origin airport keeps the file count in the low thousands, comfortably within
  static-host limits.
- **Versioning:** each result pins a data version as well as a methodology version, so old links
  stay reproducible. `sources.json` records source URL, retrieval date and checksum of downloaded
  datasets.
- **Fixed once published:** `coords.json` and `aircraft.json`, as they decide a result; `2026.12` is
  published (2026-12-29). Names of airports, cities and regions can be corrected in place.
- **Updates** mean rebuild and redeploy, e.g. quarterly or when a source publishes a new edition.

A server or database becomes necessary only for: live per-flight lookups (TIM API by date and
flight number), user accounts or trips synced between devices, the public computation API, or
transit routing (phase 3, an external router service). Even then, the static files stay the source
of truth for reference data.

### 4. Flight data strategy

The hard gap: **which aircraft actually flies a route** comes from schedule data (OAG, Cirium),
which is proprietary. Google's typical-emissions API does not close it: it returns grams per
passenger per cabin class only, no aircraft types, so it cannot drive the LTO + CCD trace.

| Need | Source |
|---|---|
| Result when no aircraft is chosen | Own engine with the documented default aircraft per distance band |
| Typical figure for the route, for comparison | Google TIM Scope 3 figure, model version 2, snapshotted at build time (A3) |
| Explain, what-if, chosen aircraft, non-CO2, life cycle | Own engine on open fuel tables (Poll–Schumann model) |
| "Newer aircraft" lever | What-if against the newer sibling of the assumed aircraft (ICAO Doc 8643 family), not a claim about the route |
| Validation | Own engine vs TIM snapshots on a fixed route sample, run in CI |
| Real per-flight data (future) | EU Flight Emissions Label, as airline participation grows |

Why not the EEA Tier 3 tables: their EUROCONTROL legal notice limits the data to EU inventory
use, forbids comparing fuel efficiency between aircraft models and requires written consent
otherwise, which rules out a public repository and the aircraft what-if. FEAT (BADA-based) carries
the same restriction. The fuel tables are therefore simulated with the openly licensed Poll–Schumann
model (`data-pipeline/fuel/`, Python, writes `aircraft.json` of a data version): standard mission
per type (ISA, no wind, design Mach, the cruise level that burns the least fuel among those the
aircraft can hold at its weight); payload = the seats of the reference layout at the methodology
load factor plus belly cargo at the pycontrails global hold load factor by distance (Dray et al.);
LTO = fuel below 3,000 ft plus ICAO taxi and take-off times.

Fuel is split between passengers and belly cargo by payload mass, the rule Google TIM uses. The
fuel tables carry the pycontrails cargo instead, more than T-100 on mid-length wide-body stages and
less on the shortest and longest; matching T-100 would change B787-9 fuel by −2 % to +1 %.

**Comparison with Google TIM.** TIM 4.0.0 (2026-12-09) added nitrogen and sulfur oxides, water vapor
and soot to its figures, so they no longer match our combustion + production scope. The like-for-like
baseline is TIM 2.0.0, still shown on its Scope 3 page (`engine/test/tim-2.0.0.json`). Seats, cargo
share, load factor and fuel come from their own sources. The default aircraft bands were chosen by
comparison with TIM (A9), so the 3,700–4,500 km row is a fit, not a check. LHR–IST is left out: it is
flown by narrow- and wide-bodies.

| Group | Economy | Premium | Business |
|---|---|---|---|
| Long-haul, 9 routes: median (range) | −5 % (−21 to 0) | −1 % (−8 to +13) | +5 % (−6 to +18) |
| Short-haul, 6 nonstop flights, range | −16 to +18 % | — | — |
| 3,700–4,500 km, 3 routes, range | 0 to +18 % | — | −3 to +18 % |

- **TIM's "typical" figure is a poor yardstick for short routes:** it is a median over up to 20
  itineraries, connections included. PRG–MAD is 202 kg as typical, but 140–149 kg on its three
  nonstop flights; we give 153 kg.
- **One flight number has no single figure:** BA853 PRG–LHR is 85 kg in June 2026 and 103 kg in
  December; we give 100 kg. TIM uses the scheduled aircraft and a monthly load factor, and shows
  neither the type nor the seats.
- **Very short flights run low:** PRG–FRA is 53 kg against 58 and 63 kg. The distance is not the
  cause (TIM 2.0.0 uses 433 km, we use 428 km); airline seats, load and the fuel table remain.
- **From 3,700 to 4,500 km** the default is the B737-800. With the B787-9 the same three routes were
  16–29 % low in economy and 83–124 % high in business.
- **Detour:** TIM 2.0.0 uses 1.01–1.07 × great-circle per route, we use a flat 1.052. In the Teoh et
  al. dataset (Zenodo 8369564, airport pairs, `ratio_distance_inefficiency`) the median falls from
  1.10 below 500 km to 1.03 above 5,500 km. TIM 4.0.0 multiplies
  the fuel by a route factor instead (1.22 for PRG–FRA).

**Fuel tables, tested on their own.** Where TIM shows its load factor and cargo share and the airline
flies one layout, the flight's total fuel can be worked back from the per-passenger figure and
compared at the same distance (inputs in the same JSON). For UA935 the result matches the B787-9 table
in the TIM README within 0.1 %, which validates the method.

| Flight | Type | Distance | Our fuel against TIM |
|---|---|---|---|
| UA935 LHR–LAX | B787-9 | 8,921 km | +4 % |
| LX14 ZRH–JFK | A330-300 | 6,449 km | +4 % |
| LY396 MAD–TLV | B737-800 | 3,593 km | +9 % |
| MS778 LHR–CAI | A350-900 | 3,563 km | −12 % |

TIM shows cargo shares of 0.4–0.8 % on the narrow-body flights and, where it uses its distance bands,
17 % at 3,563 km and 22–23 % at 6,600–9,600 km on wide-bodies, against our 0.5 %, 15 % and 23 %; at
about 10,600 km it uses 31 %.

Owning the engine is what makes the trace and switchable assumptions possible; TIM is the
independent check, shown to users and enforced in CI.

### 5. Web app

- Static site, client-side calculation, deployable to any CDN. No accounts in v1.
- Security: Astro writes a Content Security Policy into every page, with the hashes of its own
  scripts and styles. A script written into a page (`is:inline`) needs `allowScript`. The other
  headers and the caching are in `firebase.json`.
- Addresses have no slash at the end; the hosting redirects those that do.
- Checked on a preview address (2026-12-29): files under `/_astro` are kept for a year, but the
  error page for a missing one is not. The local emulator ignores that rule for `404.html`.
- The domain `routeprint.org` is registered (2026-12-29); every shared picture and every preview of a
  link names it. Its DNS records have to point straight to Firebase: a proxy of another company would see
  each request, and the Privacy page names only Google.
- State in the URL: every result is a shareable, reproducible link (see "Shareable links" below).
- Map: an SVG drawn with d3-geo from Natural Earth outlines (`web/src/map/world.json`, built by
  `data-pipeline/map/`), 79 KB gzip in one file (A8). It is not part of a data version, because it
  does not affect a result. The line on the ground is the great circle; the raised arc is a drawing.
- The explain view is generated from the engine trace, so it can never drift from the calculation.

#### Shareable links

A shared link opens the page with identical inputs, identical assumptions and an identical
result, now and years later. The URL carries the inputs and the pinned versions; the result is
recomputed by the deterministic engine, never stored in the URL (shorter, and cannot be edited to
show a fake number).

```
https://routeprint.org/en/flight?legs=PRG-JFK,JFK-PRG&cabin=J&pax=2&m=2026.1&d=2026.12
```

Business class, two passengers, return; the default non-CO2 setting is omitted.

| Parameter | Meaning | Format / default |
|---|---|---|
| `legs` | Ordered legs, comma-separated; a stop is always two legs (`PRG-FRA,FRA-JFK`) | `FROM-TO` IATA codes, optional `:TYPE` ICAO aircraft type (`PRG-JFK:B789`) |
| `cabin` | Cabin class | `Y` economy (default), `W` premium economy, `J` business, `F` first |
| `pax` | Passengers | Integer from 1 to 9, default 1 |
| `nonco2` | Non-CO2 assumption | One of the methodology's listed values; omitted = methodology default |
| `m` | Methodology version | Always written into shared links |
| `d` | Reference data version | Always written into shared links |

- **Pinning:** a hand-typed URL without `m`/`d` uses the latest versions; the page then rewrites
  its own URL (`history.replaceState`) so that copying it pins them.
- **Trips a link can hold:** what the form can express, i.e. one way or return with at most one stop
  and one aircraft type for all flights. Anything else counts as invalid. A one-way trip that ends
  where it began (PRG–FRA–PRG) has the same link as a return, so it is shown as one.
- **Canonical form:** uppercase codes, fixed parameter order, defaults omitted except `m` and `d`
  — the same trip always produces the same link.
- **Newer version available:** the shared result is shown as calculated, with a notice offering
  the result under the current methodology and the difference.
- **Retention:** every methodology version and every data version stays deployed, otherwise old
  links would break. Methodology files are tiny; data versions are a few MB and published a few
  times a year. Revisit if that grows.
- **Robustness:** unknown parameters are ignored. When a part is invalid, no result is shown: the
  form opens with everything that could be read and a note to check the trip. An unreadable `legs`
  leaves the route empty. An unknown or unreadable `m` or `d` shows a message instead, with a link
  that calculates with the current versions.
- **Locale** is in the path only; the same link in another language gives identical numbers.
- **Privacy:** the URL holds trip inputs only, no personal data and no tracking parameters.
- **Social previews:** v1 uses a generic preview image and title. Per-result previews (route map
  + number, wanted since 2026-12-29) need server rendering and come with the backend (section 8),
  together with the public API (section 7), as both run the engine on a server.
- **Short links** (`/s/<id>`) are not needed for v1, as links stay short; possible later with
  Firestore.

### 6. Internationalisation (from day one)

- No user-facing string in code: all UI text in message catalogs (`web/src/i18n/<locale>.json`),
  written so that no text needs a plural form (design.md). Units (kg, t, km) are still in the code:
  they are the same in all languages planned so far.
- A page with components that run in the browser carries the texts of its own language as JSON
  (`Messages.astro`, 5–7 KB gzip); no other language is downloaded.
- Locale-aware formatting through `Intl` (numbers, units, dates), except "1er" in French and
  "1º" in Portuguese, which `Intl` does not write (`format.ts`). Calculation is always metric;
  imperial is a display option only.
- Methodology explanations and source summaries are content files per locale
  (`content/<locale>/...`, separate from the message catalogs, which the landing page, the
  planner and My flights send to the browser), English as the reference. A test checks
  that every language has all texts, values, sources and links of the English one.
- A language also needs its names of cities and regions, `cities/<locale>.json` and
  `regions/<locale>.json` in the current data version (a test checks it), and the usual
  country names that `Intl` does not give, its articles and its words for island and region, in
  `web/src/airports.ts`.
- Layout tolerant of longer strings and RTL (logical CSS properties).
- Locale in the URL path (`/en`, `/cs`, `/de`, `/es`, `/fr`, `/pt-br`) for shareable, indexable
  pages, which point to each other with `hreflang`, `/pt-br` also for Portuguese without a region.
  One set of page files in `web/src/pages/[locale]/` serves all languages.

### 7. Later phases — room left in the design

| Phase | Adds | Architectural hook |
|---|---|---|
| 2 | Aircraft and airport life cycle, luggage, in-flight services (ATP-DEC style) | New scope layer + parameters; no engine restructuring |
| 3 | Rail and bus comparison | `mode: rail`; transit router behind a `Router` interface. Candidates: Transitous (community MOTIS deployment, Europe-wide) or self-hosted MOTIS / OpenTripPlanner on GTFS. Rail factors per country electricity mix. |
| 3 | Car | `mode: road`; road router (Valhalla, GraphHopper or OSRM). Vehicle type and occupancy as parameters. |
| 4 | Trip planner on the map | Multi-modal itinerary comparison using the same engine and trace. |
| Later (wanted, 2026-12-29) | Public computation API (e.g. for Locus Map), usable with one simple `GET` address like a shared link | Same engine behind an HTTP endpoint (serverless/edge function); request = `Trip`, response = `Result` with trace. |
| Dream (2026-12-29) | Android and iOS app with the same functions | Same API and login as the site (section 8), so My flights sync between devices. The engine has no web dependency, so the result stays the same everywhere. |
| 5 | Any routing system (GraphHopper, Mapbox, Valhalla, MOTIS, …) | One `Router` adapter per provider; provider chosen per mode and region. Check each provider's terms on caching and displaying results on third-party maps. |
| 5 | Live flight and train offers | `OfferSource` adapters (flight search APIs, rail operator APIs) return candidate itineraries with real schedules, aircraft types and prices. Server-side only (API keys, caching, rate limits). |
| 6 | Carbon-optimised trip planner | Planner layer: routers + offer sources → candidate itineraries → engine → ranking. Shows the trade-off set (CO2e vs. time vs. price), not a single "greenest" answer. |
| 6 | Personal footprint tracking | Built for flights as My flights, in one browser (section 8). Later: other modes, and syncing between devices. |

Routers and offer sources only supply itineraries, geometry and distance per leg; emissions always
come from the engine, so every mode and every provider is explained the same way.

```
 Router adapters ─────┐
 (GraphHopper, Mapbox, │      candidate       +--------+   Result + trace   +----------+
  MOTIS, Valhalla)     ├────> itineraries ───>| Engine |──────────────────> | Ranking  |
 Offer sources ────────┘                      +--------+   per itinerary    | CO2e /   |
 (flight, rail APIs)                                                         | time /   |
                                                                             | price    |
                                                                             +----------+
```

### 8. Growth path: accounts, saved calculations, blog

Static-first does not lock the site in. Astro renders pages statically by default and lets single
routes opt into server rendering (`export const prerender = false`) once a server adapter is
added; API endpoints live next to pages (`src/pages/api/*.ts`).

| Feature | Approach | Needs a server? |
|---|---|---|
| Blog | Markdown content collection in the repo, built statically, translatable like methodology pages | No |
| Login | Firebase Authentication (email link, Google, Apple); ID token verified server-side | Only for token verification |
| My flights (built) | `localStorage`, one JSON document that is also the export file: a format name and version, and per flight `legs` as in links, `cabin`, `date`. No result and no methodology or data version; recalculated on view (`web/src/flights.ts`). A list this version cannot read is never overwritten | No |
| My flights on several devices | Firestore, the same entries as in the browser | Yes — API endpoints |
| Saved calculations | Firestore, one document per saved trip: input `Trip` + methodology and data version, **not** the computed result; recomputed on view so it stays reproducible | Yes — API endpoints |
| Public computation API | Same TS engine in an endpoint | Yes |

Hosting on Google Cloud:

- **Firebase Hosting** serves the static pages and data files through its CDN.
- **Cloud Run** runs the Astro Node adapter for the few server routes and the API; Firebase
  Hosting rewrites `/api/**` and the account pages to it. Scales to zero, so it costs nothing
  while unused.
- **Counters of views** (design.md D7), later: log-based metrics of Cloud Logging. They need a billing
  account, are free at our size (150 MiB a month), and keep their numbers for only 6 weeks. The
  filter that excludes the request logs from storage comes first, and only then the link between
  Hosting and Cloud Logging: otherwise Google stores each request with IP address and trip for 30
  days. The counters get only the path without its query, and the language. Only addresses of
  existing pages count, or whatever someone types would become a counter.
- Firestore and Firebase Auth are pay-per-use with free tiers; no always-on database instance.

Rule for v1 so the growth path stays cheap: keep the engine pure, keep reference data in static
files, and use no host-specific APIs in the app code.

## Quality and verification

Partly in place: CI runs the typecheck, the site build, the tests (exact outputs, TIM comparison, a
source for every parameter) and the REUSE check. Published worked examples, schema
validation and the pseudo-locale test (design.md) are planned.

- Golden tests against published worked examples (TIM fuel table, EASA FEL examples, ATP-DEC
  figures where reproducible), plus exact expected outputs per retained methodology version.
- CI cross-check against TIM snapshots on a fixed route set; deviations above a threshold fail the
  build and must be explained in the methodology changelog. ICAO ICEC 2026 (CO2 only, has an API)
  is a candidate second baseline.
- Every parameter file validated against a schema: no value without a source id.

## Open decisions

| # | Question | Options | Proposal |
|---|---|---|---|
| A1 | Engine language | TypeScript; Kotlin Multiplatform compiled to JS | **Decided: TypeScript.** Website only; KMP's benefit is native reuse, which is not planned. A future computation API (e.g. for Locus Map) runs the same TS engine server-side. |
| A2 | Web framework | Vite + light UI library; SvelteKit (static); Astro with interactive islands | **Decided: Astro.** Content-heavy (methodology, blog, i18n) with islands (Preact) for calculator and map; per-route server rendering covers the growth path (section 8). |
| A3 | TIM API usage | Build-time snapshots; live via cached proxy | Build-time snapshots for v1: no backend, no API key in the client. **Decided: like-for-like figure** (2026-12-25). `computeScope3FlightEmissions` with `modelVersion` major 2: it covers combustion + production as we do, while 4.0.0 adds other pollutants. Compared with our result without non-CO2, labeled with version and year. Its route figure still mixes in connecting itineraries, so the label says so and short routes never get a "matches" claim. If Google retires version 2, the last snapshot stays, marked with its date |
| A4 | Licence | Code: MIT / Apache-2.0 / AGPL / MPL | **Decided.** Public GitHub repository. Code **Apache-2.0**; own text (methodology, explainers, blog) **CC BY 4.0**; data files built from TIM API figures **CC BY-SA 4.0**. Per-path licences following the REUSE convention (`LICENSES/` + SPDX tags). |
| A5 | Hosting | Firebase Hosting (+ Cloud Run later); Cloudflare Pages; Netlify | **Decided: Firebase Hosting.** Static today; the Google Cloud backend (section 8) attaches without migrating hosts. |
| A6 | Non-CO2 application | Multiplier on TTW CO2; on WTW; per-effect model (ATP-DEC) | Multiplier on TTW for v1; per-effect model as a later methodology version |
| A7 | Independence vs. offer integrations (phase 5+) | Plain links out to booking sites; affiliate partnerships; no booking links at all | Plain links out by default. If a flight or rail API is only available under affiliate terms: disclose it on the page, and keep ranking rules public and commission-blind. Decide before phase 5. |
| A8 | Map | Drawn map from public-domain outlines; MapLibre GL with self-hosted PMTiles (OpenStreetMap extract); OSMF vector tile service; commercial provider | **Decided: drawn map for now** (2026-12-26, replaces self-hosted PMTiles of 2026-11-14). A route needs no zoom: outlines and code are below 100 KB, against 280 KB for MapLibre before the first tile and a 45 MB tile file for zoom 0–6 (191 MB for 0–7) outside git. Both keep "no tracking" true. MapLibre with self-hosted tiles comes with the map-based trip planner (phase 4); to check then: whether Firebase Hosting serves parts of a file, which PMTiles needs. |
| A9 | Result when no aircraft is chosen | Own default aircraft per distance band, Google TIM as comparison; Google TIM figure as headline with an illustrative breakdown | **Decided: own default per band** (2026-11-14). The trace then always sums to the headline; TIM stays an independent check. **Reference types** (2026-12-25), by distance flown: A320 (ceo) below 3,700 km, B737-800 up to 4,500 km, B787-9 above — mainstream current aircraft, not the newest, so the default does not flatter. **Calibration rule:** per band, keep the candidate whose results best match Google TIM's per-class figures over a fixed route sample (TIM reflects the fleet actually flying); split the band or move the boundary if no single type fits. The A320 ends at 3,700 km because its simulated range does; the B737-800 (simulated to 4,630 km) replaced the B787-9 in the middle band after the 3-route comparison in section 4. **Known limits:** results step at each boundary, per passenger economy / business 464 / 696 to 508 / 762 kg at 3,700 km and 623 / 934 to 442 / 1,767 kg at 4,500 km, because wide-bodies split fuel over more seats and weight business 4 instead of 1.5; the B787-9 result also drops 9 % at 5,500 km great-circle (economy 570 to 516 kg), where the measured cargo share steps, so LHR–JFK comes out below the slightly shorter LHR–DXB; both kinds fly these distances, so the trace marks the default and the user can choose. The B787-9 is simulated up to 12,038 km flown (about 11,443 km great-circle); longer flights, e.g. SIN–JFK, are extrapolated and flagged. A regional band (ATR 72, Dash 8-400, E195) for flights under ~600 km is added with the rail comparison (phase 3). |
