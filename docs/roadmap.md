# Routeprint — roadmap

What is planned and what is open; nothing here is built yet.

What exists is in [architecture.md](architecture.md) and [design.md](design.md). The order can
change with what people use.

## Next

| What | Why, and what it needs |
|---|---|
| **Small server** | One Cloud Run service next to Firebase Hosting, which passes single addresses on to it. Runs the engine unchanged (Astro with the Node adapter), costs nothing while unused, but needs a billing account |
| Previews with the trip's own number | Networks read only what a server sends, so today every shared trip has the same picture |
| Public API | One `GET` address with the parameters of a shared link; answers with the result and every step. Wanted for Locus Map too |
| Counters of views | See below; they need the billing account too |
| Pages for well-known routes | "Prague to New York" is what people search for; each page needs content of its own |
| Faster map on phones | The result page reaches 87–90 in Lighthouse, below the goal of 95 |

**Counters of views** (agreed 2026-12-29, postponed the same day; [design.md](design.md) D7) are
log-based metrics of Cloud Logging, free at our size (150 MiB a month), with only 6 weeks of
history.

1. First the filter that excludes the request logs from storage, then the link between Hosting and
   Cloud Logging. Otherwise Google stores each request with IP address and trip for 30 days.
2. The counters get only the path without its query, and the language. Only addresses of existing
   pages count, or whatever someone types would become a counter.
3. The Privacy page says so before they start.

## Calculation

| What | Notes |
|---|---|
| Detour per route | Factors per route and country from Teoh et al. instead of 5.2% for all, one file per origin airport |
| Google TIM next to our result | As an independent check in the calculation and the levers: `computeScope3FlightEmissions`, model version 2, saved when the data is built, labeled with version and year. Its figure can include connections, so never "matches" on short routes. Data files with TIM figures are CC BY-SA 4.0. If Google retires version 2, the last snapshot stays, marked with its date |
| Regional aircraft | ATR 72, Dash 8-400 and E195 for flights below about 600 km, with the rail comparison |
| Life cycle | Aircraft, airports, luggage and service on board, after ATP-DEC; a layer of its own. Until then the result says "not counted yet" |
| High-altitude effects in detail | A model per effect instead of one multiplier, as a new methodology version (A6) |
| Load factors by region | Where published averages exist |
| Second baseline | ICAO's calculator (CO₂ only, has an API) |
| Real data per flight | EU Flight Emissions Label, once more airlines take part |
| Terms of the T-100 data | Not clarified at the release (2026-12-29): its data.gov record says CC0 but also "otherRestrictions"; we use only shares computed from it |

## Site

- A notice when a link uses an older methodology: "Calculated with methodology 2026.1. With the
  current version 2026.3: 640 kg (−3%)". Needed with the second version, together with a changelog.
- Fuel per kilometer at three distances in the calculation, to explain short flights.
- Learn pages and a blog, as Markdown in the repository.
- The average person of the visitor's country as a comparison, by language, never by IP address.
- Miles and pounds as a display option; the calculation as text or CSV.
- More languages: Italian, Polish, Dutch, Japanese, Korean and simplified Chinese; much later Arabic
  and Hindi, which need work on the layout.
- About: what the site costs and what support brings in, once there is something to show.
- Short links (`/s/<id>`), only if links get too long.
- CI: a pseudo-language for long texts, a schema for the parameter files, and tests against
  published worked examples (TIM fuel table, EASA label, ATP-DEC).

## Accounts

A login follows only if people use My flights: Firebase Authentication, and Firestore with the same
entries as in the browser, so that flights sync between devices. A saved trip holds its inputs and
versions, never the result.

**A dream** (2026-12-29): an Android and iOS app with the same functions, login and API. The engine
has no web dependency; working offline would mean running it in the app.

## Beyond flights

| Step | Notes |
|---|---|
| Rail, bus and car | `mode` of a leg is ready for them. Routers behind one interface: Transitous, MOTIS or OpenTripPlanner for rail, Valhalla, GraphHopper or OSRM for the road. Rail needs factors by electricity mix |
| Trip planner on a map | MapLibre with our own tiles (A8); check whether Firebase Hosting serves parts of a file, which PMTiles needs |
| Real offers | Flight and rail APIs for schedules, aircraft and prices, only through the server |
| Planner that weighs CO₂e, time and price | Shows the trade-offs, not one "greenest" answer |

Routers and offers only supply routes and distances. The emissions always come from the engine, so
every mode is explained the same way.

**Open question (A7):** links to booking sites. Plain links by default; if an API exists only under
affiliate terms, the page says so and the ranking stays public and blind to commission.

## Not planned

Offsets of any kind, advertising, company sponsorship, and equivalents whose values vary too much to
defend, such as trees or phone charges.
