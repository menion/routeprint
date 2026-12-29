# Routeprint — architecture

How the calculation, the data and the site work today, and why they are built this way.

Owner: Menion. Rules for pages and texts: [design.md](design.md). Plans: [roadmap.md](roadmap.md).

## Principles

| Principle | Consequence |
|---|---|
| Every number is traceable | The engine returns each step with value, unit and source, not just a total |
| Methodology is data, not code | Values live in versioned files with their sources; code only applies them |
| Assumptions are visible | Contested choices are named parameters with alternatives, each cited |
| Reproducible | A link pins the versions of methodology and data, so it gives the same result years later |
| No commercial bias | No offsets, affiliate links or sponsors; support from individuals only |
| Private and cheap to run | Everything is calculated in the browser; no backend and no accounts |
| Not only for flights | A trip is a list of legs, and a leg has a mode; flight is the first |

```
methodology/, sources/ ──┐
                         ├─ site build ──> static pages and JSON files ──> Firebase Hosting
content/, web/ ──────────┘                                                       │
data-pipeline/ ──> web/public/data/ ─────────────────────────────────────────────┤
                                                                                 v
                        browser: trip in the address ──> engine ──> result with every step
```

## Components

### 1. Methodology (versioned parameters + bibliography)

- `methodology/<version>/flight.yaml` has the values of the calculation, `context.yaml` what a
  result is compared with. The site build makes one file of them,
  `/data/methodology/<version>.json`.
- Every parameter has a value, a unit, a source id and a rationale, and where useful the page or
  table and cited alternatives.
- `sources/bibliography.json` (CSL-JSON) has one entry per paper, dataset or regulation; what each
  is used for and its license are in `content/<locale>/sources.yaml`. Tests check that all ids
  match.
- **`2026.1` is published (2026-12-29) and fixed.** A change that alters any output is a new
  version: a value, but also a formula, interpolation, fallback or rounding in the engine. Old
  versions stay available and keep their code path, and CI holds exact expected results for each.
  Only the values of the SUV and the bath in `context.yaml` can be corrected in place: they change
  neither a footprint nor the date the climate budget lasts to. They replaced an average car
  right after the publication.

| Parameter | Value in 2026.1 | Source |
|---|---|---|
| Burning the fuel | 3.1894 kg CO₂ per kg | ISO 14083 heating value × CORSIA carbon intensity, as in Google TIM |
| Producing the fuel | 0.6465 kg CO₂e per kg | CORSIA life-cycle value, as in Google TIM |
| Shortest distance | Haversine, mean Earth radius 6,371.0088 km | IUGG |
| Detour | 1.052 for all routes | Teoh et al., ADS-B flight tracks (Zenodo 8369564) |
| High-altitude effects | **1.7** × CO₂ from burning; 1.0 (CO₂ only) and 3.0 (high) | 1.7: UK Government. 3.0: Lee et al. 2021, all effects of aviation ÷ CO₂ (100.9 / 34.3 ≈ 2.9). Teoh et al. 2024 argue for lower contrail values |
| Aircraft when none is chosen | A320 below 3,700 km flown, B737-800 to 4,500 km, B787-9 above | Own choice (A9) |
| Seats | Wide-bodies and 737 MAX 8: a published layout, e.g. B787-9 with 262 economy and 28 business seats. Other narrow-bodies: 176–180 seats, 12 of them business (assumption) | Airbus and Boeing airport planning documents; totals of narrow-bodies: median in pycontrails. Only counts are cited, nothing is copied |
| Space of a seat | Narrow-body 1 / 1 / 1.5 / 1.5, wide-body 1 / 1.5 / 4 / 5 (economy / premium / business / first) | IATA RP 1726, as documented by Google TIM |
| Occupied seats | 83% | Default of Google TIM 4.0.0; US T-100 2025 as a check: 79% narrow-body, 83% wide-body |
| Passengers' part of the payload | Narrow-body 0.995; wide-body 0.85 below 5,500 km shortest distance, 0.77 above | US T-100 2025, computed by `data-pipeline/cargo/` at 100 kg per passenger; flights touching the US only |

### 2. Calculation engine

- A pure library: `calculate(trip, methodology, data)` returns the result. It loads nothing and
  knows nothing of the site, so it can also run on a server. The code of the site uses nothing that
  only one hosting has.
- **Trip:** `legs`, `passengers`, `cabin`. A leg has a mode, two airports and optionally an
  aircraft; a stop is always two legs. There is no airline, as no open data makes the result depend
  on it.
- **Result:** totals per passenger and for all, in three layers (burning, producing, high-altitude
  effects), the low and high end of the range, and `trace`, the list of steps.
- **Fuel** has two parts, as in the European standard method: a fixed one for take-off and landing,
  and one for climb, cruise and descent, interpolated by distance. Outside the table (below 125 NM
  or beyond the simulated range) it is extrapolated from the two nearest values, and the step says
  so.
- **Fallbacks are steps too:** the assumed aircraft, or a cabin the layout does not have (priced by
  the space of its seats, `notInLayout`).

### 3. Reference data

Read-only and rarely changed, so there is no database: scripts in `data-pipeline/` turn the raw data
into static files in `web/public/data/<version>/`.

| File | Content | Size (gzip) | Loaded |
|---|---|---|---|
| `coords.json` | Airport codes and positions | 46 KB | At once on the result page and with a filled My flights |
| `aircraft.json` | Fuel by type and distance, seats | 1 KB | With `coords.json` |
| `airports.json` | Code, name, city, country, size, further names | 104 KB | For the search on the first tap into a field; after a result for the city names |
| `cities/<locale>.json` | City names that differ from the English ones | 3–7 KB | With `airports.json`; none in English |
| `regions/<locale>.json` | Airports of 305 regions and islands, with their names | 8–9 KB | Only for the search |
| `sources.json` | Address, date and checksum of the raw data | — | Never by the site |

- **Fixed once published:** `coords.json` and `aircraft.json`, as they decide a result; `2026.12` is
  published (2026-12-29). Names of airports, cities and regions can be corrected in place.
- Every version stays online, otherwise old links would break.

| Source | Used for | License |
|---|---|---|
| OurAirports | Positions, codes, names. `served_cities.csv` corrects suburbs, small towns and names that are not English for 634 airports, reviewed by hand | Public domain |
| Wikidata | City and region names. Titles of the Wikipedia articles, as Wikidata's own labels contain errors; only Brazilian Portuguese, which has no Wikipedia of its own, takes the labels first. Areas without an agreed border, such as Patagonia, are left out | CC0 |
| [pycontrails](https://github.com/contrailcirrus/pycontrails), Poll–Schumann model | Simulated fuel | Apache-2.0 |
| Natural Earth 1:50m, 5.1.2 | The map, which does not affect a result | Public domain |
| Google TIM 2.0.0 | Tests only ([validation.md](validation.md)) | CC BY-SA 4.0 |

### 4. Fuel tables

Which aircraft flies a route is only in schedule data that must be bought, and Google's figures come
without fuel or aircraft type. So the site has its own fuel tables:

- **Simulated** with the open Poll–Schumann model (`data-pipeline/fuel/`): standard atmosphere, no
  wind, the usual cruise speed, and the level that burns the least fuel among those the aircraft can
  hold at its weight. The load is the seats at 83% plus the usual belly cargo by distance (Dray et
  al.). Take-off and landing means the fuel below 3,000 ft plus standard taxi and take-off times.
- **Not the EEA tables:** the legal notice of EUROCONTROL limits them to EU inventories and forbids
  comparing aircraft. FEAT has the same limits.
- **Cargo:** fuel is split between passengers and cargo by mass, with the shares from T-100. The
  tables were simulated with the cargo of pycontrails; matching T-100 there would change the fuel of
  the B787-9 by −2 to +1%.

### 5. Site

- Static pages by Astro; Preact only where something moves or calculates. One set of page files in
  `web/src/pages/[locale]/` serves all languages.
- **Map:** SVG drawn with d3-geo from `web/src/map/world.json`, built by `data-pipeline/map/`. The
  line on the ground is the shortest way, the raised arc a drawing. Map and city names load after
  the result is painted.
- **My flights:** `localStorage`, one document that is also the export file: format, version, and
  per flight the legs as in links, cabin and date. No results; they are calculated on view. A list
  this version cannot read is never overwritten.
- **Security:** Astro writes a Content Security Policy with the hashes of its scripts and styles
  into every page. A script written into a page (`is:inline`) has to go through `allowScript`.

#### Shareable links

The address holds the inputs and the versions, never the result, so nobody can edit in a fake
number.

```
https://routeprint.org/en/flight?legs=PRG-JFK,JFK-PRG&cabin=J&pax=2&m=2026.1&d=2026.12
```

| Parameter | Meaning | Format |
|---|---|---|
| `legs` | Flights in order; a stop is always two | `FROM-TO`, optional `:TYPE` for the aircraft (`PRG-JFK:B789`) |
| `cabin` | Cabin | `Y` economy (default), `W` premium economy, `J` business, `F` first |
| `pax` | Passengers | 1 to 9, default 1 |
| `nonco2` | High-altitude effects | One of the values of the methodology; left out for the recommended one |
| `m`, `d` | Versions of methodology and data | Always written; without them the newest, and the page then adds them |

- **What a link can hold** is what the form can express: one way or return, at most one stop, one
  aircraft type. A one-way trip that ends where it began is shown as a return, as both have the same
  link.
- **One form:** codes in capitals, fixed order, defaults left out except `m` and `d`.
- **Damaged links:** unknown parameters are ignored. If a part is invalid, there is no result; the
  form opens with everything that could be read. An unknown version gets a message and a link that
  calculates with the current ones.

### 6. Languages

- All texts are in `web/src/i18n/<locale>.json` or, for text pages, in `content/<locale>/`; English
  is the reference. Tests check that every language has all texts, values, sources and links.
- A visitor gets one language only: pages are built per language, and those with components carry
  its texts (5–7 KB).
- Numbers, dates, days, months and years through `Intl`, except "1er" and "1º" (`format.ts`). The
  units kg, t, km, liters and kWh are written in the code and the texts.
- **A new language needs** both text folders, `cities/` and `regions/` files, an entry in
  `web/src/i18n/locales.ts`, and in `web/src/airports.ts` its usual country names, articles and
  words for island and region.

### 7. Hosting

- **Firebase Hosting**, free plan: up to 10 GB of traffic a month, then the site pauses. Commands
  are in the [README](../README.md#publishing).
- `firebase.json`: addresses without `.html` and without a slash at the end, security headers, a
  year of caching for files with a hash in their name, `no-cache` for the rest. `404.html` has its
  own rule, so that the error page for a missing file with a hash is not kept for a year; the local
  emulator ignores it.
- **Domain:** `routeprint.org` at Cloudflare, "DNS only". A proxy would see each request, and the
  Privacy page names only Google. `www` redirects.

## Tests

CI runs type check, build and the REUSE check, and tests for: exact results per version, the
comparison with TIM, a source for every value, complete languages, links, search and map.

## <span id="open-decisions"></span>Decisions

| # | Question | Decision |
|---|---|---|
| A1 | Language of the engine | **TypeScript.** Kotlin Multiplatform would help native apps only |
| A2 | Framework | **Astro** with Preact islands: mostly text, some interaction, and single pages can move to a server later |
| A3 | Google TIM | **Version 2.0.0 as comparison**, never as input: it covers the same scope, while 4.0.0 adds other pollutants |
| A4 | License | Code Apache-2.0, own texts CC BY 4.0, data files with TIM figures CC BY-SA 4.0, per path with REUSE |
| A5 | Hosting | **Firebase Hosting**: free while small, and Cloud Run can join it without moving |
| A6 | High-altitude effects | **One multiplier on the CO₂ from burning**; a model per effect can come as a later version |
| A8 | Map | **A drawn map** (2026-12-26): a route needs no zoom, and it stays below 100 KB, against 280 KB of code plus tiles for MapLibre |
| A9 | Aircraft when none is chosen | **Own default by distance** (2026-11-14), so the steps always add up to the result; details below |

**A9 in detail.** The types are common current aircraft, not the newest, so the default does not
flatter (2026-12-25). For each band the candidate stays whose results match Google TIM best on fixed
routes, as TIM reflects the fleet that really flies. The A320 ends at 3,700 km because its simulated
range does. Also considered: A320neo, A330-300, B777-300ER and A350-900.

Known limits:

- **Steps between the bands**, as a wide-body spreads its fuel over more seats and counts a business
  seat 4 instead of 1.5 times. Economy / business go from 464 / 696 to 508 / 762 kg at 3,700 km, and
  from 623 / 934 to 442 / 1,767 kg at 4,500 km. Both kinds fly these distances, so the result names
  the assumed aircraft, and another one can be chosen.
- **A step at 5,500 km shortest distance**, where the measured cargo share changes: economy from 570
  to 516 kg. LHR–JFK therefore comes out below the slightly shorter LHR–DXB.
- **Beyond 12,038 km flown** (about 11,443 km shortest distance) the B787-9 is extrapolated, for
  example SIN–JFK, and the result says so.
