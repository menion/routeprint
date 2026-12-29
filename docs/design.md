# Routeprint — product and UX design

What a person sees and does on Routeprint: get an honest footprint for a trip in seconds, then
understand where every kilogram comes from and what would change it.

Status: draft, updated 2026-12-29 (new look). Owner: Menion.
Architecture:
[architecture.md](architecture.md).

## Audience

| Who | Wants | Serves them | Priority |
|---|---|---|---|
| Everyday traveller | "How bad is this trip, and what can I do about it?" — in plain words, in seconds | Landing input, headline result, levers | **Primary** |
| Curious or sceptical reader | "Why should I trust this number?" | "?" icons on the result, explain view | Secondary |
| Journalist, teacher, researcher | Citable, reproducible figures | Shareable links, How it works and Sources, GitHub source | Secondary |
| Organisation (later) | Travel-policy numbers | Batch / API (not v1) | Later |

The site is designed for common users, not for labs or scientists. Depth is never in the way:
methodology and calculation details are one tap away for those who want them, and complete in the
public GitHub repository.

### Layers of detail (progressive disclosure)

| Layer | Where | Content |
|---|---|---|
| 1. Answer | Top of the result, on the sky | One number, plain-language range, one sentence of meaning |
| 2. Hint | "?" icon next to a number or control | Two or three sentences: what it is, why it matters |
| 3. Read more | Expandable section or explain view | Step-by-step derivation with values and short source names |
| 4. Full detail | How it works and Sources pages, GitHub repository | Parameter files, sources, changelog, engine code |

Words on layers 1–2 avoid jargon: "climate effects of contrails and other high-altitude
emissions", not "non-CO2 ERF multiplier". Technical terms appear from layer 3 on.

## Design principles

1. **Answer first, depth on demand.** One number in seconds; the full derivation one click away.
2. **A range, not false precision.** Show the default with its low–high range; round to two
   significant figures (`420 kg`, not `417.5 kg`). Exact values live in the explain view.
3. **Every number is referenced and verified** — headline, range, breakdown, lever deltas and
   comparisons alike. Each has a "?" icon with its derivation and source, never forced on the
   user. Where an independent source exists, the popup also shows the cross-check for the same scope
   (e.g. "Fuel burned and produced: 390 kg. Google TIM 2.0: 420 kg, may include connections").
4. **Assumptions are on the surface.** The non-CO2 choice is a visible control in plain words,
   not a footnote.
5. **Neutral voice.** No guilt, no green-washing, no offset upsell. State facts and comparisons.
6. **Works for everyone.** Mobile first, keyboard and screen-reader accessible (WCAG 2.2 AA),
   readable in light and dark.
7. **Modern, but fast.** Contemporary look without heavy frameworks or large images. A few small
   animations are welcome (the airplane on the globe, breakdown bar filling, clouds,
   switch transitions) — optional, sparse, and off under `prefers-reduced-motion`. Speed is a
   feature (see "Performance budget").
8. **Shareable by default.** The URL is the state; any result can be sent and reproduced.

### Performance budget

| Metric | Target |
|---|---|
| Largest Contentful Paint, mid-range phone on 4G | < 2.0 s |
| JavaScript on the landing page | < 50 KB gzip |
| JavaScript on the planner page, excluding the map | < 120 KB gzip |
| Data on the planner's critical path (coordinates, route file, aircraft table) | < 100 KB gzip |
| Map code and outlines | < 100 KB gzip, loaded after the result is visible |
| Fonts | One variable font, loaded in parts by alphabet |
| Lighthouse performance and accessibility | ≥ 95 |

Measured with Lighthouse 13.9.1 on a simulated phone, on a preview address of the real hosting
(2026-12-29): performance 100 on the landing page and My flights, but only 87–90 on the result page,
where the result shows after 1.6–2.3 s and drawing the map then keeps the phone busy. Accessibility
is 100 on all of them, and on About in the emulator.

## Information architecture

The site is multipage by nature (Astro), and will grow: learn, blog, later accounts.
The calculator is split over two pages (D6): a light landing page and a separate planner page.

| Page | Purpose |
|---|---|
| Landing | Short intro, the From → To input and three short value points; CTA to the planner. A globe drawn when the site is built, almost no JavaScript |
| Planner / result | Result, assumption switch, map, levers — the page shareable links point to |
| My flights | The visitor's own flights by year, compared with the yearly budget; kept only in the browser |
| Explain (per result) | Step-by-step derivation generated from the engine trace |
| How it works | The methodology in plain words: steps, every value with its source, assumed aircraft, range, what is not counted, version history. Describes the current version |
| Sources | Bibliography: every paper, dataset and regulation used, with what it is used for and its licence (incl. the CC BY-SA notice for Google TIM figures) |
| Learn | Short explainers: non-CO2 effects, why calculators disagree, class and aircraft impact, why short flights use more fuel per km |
| About | Why (flying worldwide: its share of warming, passengers, cargo and private jets; one person's part; disagreeing calculators), with two bar charts and a source for every figure, independence, how it is funded, who, licence, how to report a mistake |
| Privacy | What "No tracking" means (D7), what stays in the browser, what the hosting provider sees (the address of a result contains the trip), what we see of a supporter |

The main navigation holds My flights, How it works, Sources and About; the footer repeats them and
adds Privacy, the source code and "Support Routeprint". On phones the main navigation is in a second
row under the name and the two buttons; the Tab key follows that only where the browser supports
`reading-flow`, elsewhere the buttons come last (accepted).
The texts of How it works, Sources, About and Privacy are in `content/<locale>/`; values in How it
works are filled in from the methodology files when the site is built, so they cannot differ from the
calculation. The two charts on About stand at `{chart.flights}` and `{chart.trips}`: their texts are
in the message catalogs, their values in `web/src/aboutCharts.ts`.

## Core flow (v1, flights)

Landing page:

```
How much does your flight really warm the climate?
[From ...........] [To ...........]   [ See the impact ]
+ Add stop    More precise: choose aircraft
-------------------------------------------------------------- (smaller second row)
Trip [One way | Return]   Cabin [Economy ▾]   Passengers [1 ▾]
```

Planner page (desktop; mobile order in brackets):

```
+---------------------------------------------------------------+
| Prague (PRG) → New York (JFK)                     [Edit trip] |  on the sky
| One way · Economy · Passengers: 1                             |
| (1) ANSWER                          | (2) GLOBE               |
| 620 kg                          (?) |        ___---___        |
| CO₂e per passenger, one way         |      /  .--✈--.  \      |
| [All passengers together (4)]       |     |             |     |
| [plain sentence giving meaning, D3] |     |  /       \  |     |
| Range 0.39–1.0 t …              (?) |     | JFK     PRG |     |
+-------------------------------------+-------------------------+
| (3) DETAILS, CALCULATION            | (4) WHAT CHANGES THIS   |
| Jan ... Dec  yearly budget          | Business   2.5 t +300%  |
| [CO₂ only | Recommended | High]     | Return     1.2 t +100%  |
| ████████ ███ ██████  breakdown      +-------------------------+
|         [Add to my flights] [Share] | (5) IN CONTEXT          |
| > How is this calculated?           |                         |
+-------------------------------------+-------------------------+
```

Notes (numbers illustrative: TIM economy PRG→JFK 417.5 kg WTW as read in November 2026, non-CO2
1.7 on TTW):

- Landing: From, To and the CTA in the main row; trip type, cabin and passengers in a smaller
  second row with defaults (one way, economy, 1), so the start is not overwhelming but nothing is
  hidden.
- Planner: the trip collapses into a one-line summary bar with "Edit trip"; the result is the
  first thing visible, also on mobile.
- Mobile order on the planner: answer → globe → details with the collapsed calculation → what changes
  this → in context, the same as in the page, so the Tab key follows it.
- "+ Add stop" adds a Stop field between From and To; the stop shows on the map and in the
  calculation, and "Direct flight" appears as a lever.
- Airport input accepts city names, airport names and IATA codes, with fuzzy matching and
  keyboard navigation. Typing "Prague" must just work. A country, region or island lists its
  airports, "Sicily" or "Hawaii"; a region or island with the name of a larger city comes after
  that city.
- The optional aircraft type sits under "More precise" and is never required. No airline field in
  v1: no open data makes the result depend on it.
- Defaults are announced, not hidden: "Aircraft: typical for this distance (Boeing 787-9)",
  following the default aircraft per distance band (architecture A9).
- Footer on every page, except the short one for wrong addresses, carries the trust line
  "Methodology 2026.1 · data version 2026.12 · No offsets · No tracking" and links to the Privacy
  page, so the versions behind every number and the meaning of "No tracking" are always one click
  away.

## Result anatomy

| Element | Rule |
|---|---|
| Headline | One plain sentence comparing the number with the yearly 1.5 °C personal budget (D3); above 100 % it says how many yearly budgets the trip takes |
| Number | The largest thing on the page, above the headline: default methodology, two significant figures, unit and per-passenger scope always stated; a line below it says what CO₂e means |
| Year calendar | Twelve months, filled up to the day in the headline; full when the trip takes a whole yearly budget or more |
| Range | Low–high from the switchable assumptions, shown next to the number, never hidden |
| Assumption switch | Three short labels — "CO₂ only · Recommended · High" — the full explanation behind each "?" |
| Breakdown bar | Stacked by scope layer (fuel burn, fuel production, non-CO2). Until phase 2, the legend lists "Aircraft and airport life cycle — not counted yet" with a "?", and no bar segment, so the full scope is visible without implying a number |
| Precision note | What was assumed because the user did not specify it, or because the reference aircraft has no such cabin (priced by seat area) |

## Explain view

Collapsed by default; opens from "How is this calculated?", for a lever from "See the full
calculation" in its "?". Generated from the engine trace; one row per step, in calculation order:

| Step | Value | Source |
|---|---|---|
| Great-circle distance PRG → JFK | 6,550 km | Haversine on OurAirports coordinates |
| Route distance correction | × 1.05 | Teoh et al., ADS-B flight tracks, route factor |
| Fuel: take-off and landing (LTO, fixed per flight) | … kg | Poll–Schumann model (pycontrails), aircraft table |
| Fuel: climb, cruise and descent (CCD, by distance) | … kg | Poll–Schumann model (pycontrails), interpolated |
| Fuel per passenger (passenger share, seats, load factor, cabin weight) | … kg | Methodology parameters, each cited |
| … | … | … |
| Comparison: Google TIM typical for this route | … kg | Google TIM (CC BY-SA 4.0); version 2, fuel burned and produced only, may include connections; independent, not an input (architecture.md A3) |

- Fuel is always shown as its two phases, so the short-flight effect is visible: the fixed
  take-off and landing fuel is spread over fewer kilometres, and the climb is a larger share of a
  short trip. A short panel under the steps shows fuel per km at three distances for one aircraft
  (e.g. Boeing 787-9: 7.5 kg/km at 926 km, 6.1 kg/km at 9,260 km).
- Each source links to its entry on the Sources page, which links to the source itself and names the
  page or table where one was used.
- The line with the versions links to How it works.
- Copy-as-text and CSV export (low priority; researchers also have the GitHub source).

## Sharing

Every result can be shared as a link that reopens the page with the same inputs, assumptions and
result. Link format and versioning: [architecture.md](architecture.md), "Shareable links".

- **Share button** below the result opens a window with a picture of the trip (1080 × 1350 px, always
  in the light theme): address of the site, route, number with cabin and range, the headline and the
  globe. When the choice for high-altitude effects is not the recommended one, the picture says so.
  The browser draws it (`web/src/picture.ts`), so nothing about the trip is sent anywhere.
- Two buttons in it: the picture and the link. On touch devices whose browser can do it, both open
  the share menu of the system, the picture together with the link; elsewhere the picture is saved
  as a file and the link is copied. The address bar always holds the same link, so copying it
  directly works too.
- **Opening a shared link** shows the trip in the summary bar and the result with the same assumption
  switch position. Nothing to click to see the number.
- **Deep link to the explain view:** `#explain` opens the derivation directly, for citing in
  articles and discussions.
- **Older methodology:** a calm notice, not a warning: "Calculated with methodology 2026.1. With
  the current version 2026.3: 640 kg (−3%). Show current."
- **Previews** in chat apps and social networks: title and description of the page, and one picture
  for all pages (`web/public/preview.png`, 1200 × 630 px, made with `web/src/previewPicture.ts`). The
  page with a trip has a title and a description for whoever gets the link, and no `og:url`, as a
  network would then share it without the trip.
- **Later, previews with the route and the number** (wanted, 2026-12-29). Networks read only the HTML
  they get from the server, so this needs the backend of [architecture.md](architecture.md),
  section 8.

## Being found

- **Titles for search results** (`pageTitle`) say what a page is about, in words people search for;
  the headings on the pages stay short. Each page has its own description, mostly its lead.
- **One main address per page** (`rel="canonical"`), except for the page with a trip: a network could
  then share it without the trip.
- `sitemap.xml` lists every page in every language, `robots.txt` lets every robot in, also those of AI
  services. The start address gives machines the name of the site, and the start pages describe the
  calculator (`StructuredData.astro`).
- **Left out:** keywords, which Google does not use, and `llms.txt`, which it ignores (read
  2026-12-29).
- **Later:** pages for well-known routes, each with content of its own, and Google Search Console,
  which needs no code on the pages.

## Levers ("What changes this")

Ranked by size of effect for this specific trip, not a fixed list. Candidate levers in v1:

- Cabin class
- Direct vs. connecting (with the extra distance and the extra take-off/landing cycle)
- Newer aircraft: what-if against the newer sibling of the assumed aircraft (e.g. A320ceo →
  A320neo), not a claim about which aircraft fly the route
- Return vs. one-way framing

Rules for the list:

- **Cabin:** the other cabins without First, which never has a smaller footprint than Business.
- Changes below 0.5% are left out, such as premium economy on a narrow-body aircraft.
- **Stop:** a direct trip shows one example stop, the large connecting airport with the shortest way
  (at most 25% longer, each flight at least 300 km); none where nothing fits. The airports are a
  hand-picked list in `web/src/levers.ts`, not a claim about the flights on offer.
- An example stop that looks like a saving is hidden when the saving can come from our assumptions:
  another typical aircraft on the shorter flights, or a direct flight beyond the fuel data. Real
  savings stay, on very long flights that burn fuel to carry fuel.
- A direct flight that looks worse is hidden when it gets another typical aircraft: a business seat
  counts for more on a wide-body, which says nothing about flying direct.
- **Newer aircraft:** only when the whole trip uses one type, because a link holds a single one, and
  only where there is fuel data for its newer version (A320, 737-800). A chosen aircraft shows the
  way back to the typical one.
- An arrow opens the changed trip as a new step in the browser history, in the same methodology and
  data versions.
- The list is hidden while "Edit trip" is open, because trying a change would lose what was typed.

Each lever shows the resulting value and the change in percent ("Business class: 2.5 t, +300%"),
with a "?" popup proving it: the two values compared, their source, and why they differ (e.g.
business +300%: 2,470 kg vs. 620 kg, because a business seat on a wide-body counts as four economy
seats, IATA RP 1726; Google TIM as comparison). It also says when the new value is a rougher estimate
than the trip's own. "See the full calculation" opens the explain view for the alternative. The
Google TIM comparison follows once its figures are part of the data.
Rail alternatives appear here in phase 3.

## Context and comparisons

Comparisons are easy to get wrong and easy to use for manipulation, so:

- Only sourced reference points (e.g. per-capita annual emissions by country, a per-capita budget
  consistent with a stated temperature target), each with its source and year.
- No vague equivalents ("= 3 trees") unless they come from a cited, defensible calculation.
- Reference points are methodology parameters too (`context.yaml`), so they are versioned and
  translatable.
- The car comparison is a distance in words, not a bar: it is not a yearly footprint.

Reference points (D3, decided 2026-12-25, values checked at source), example Prague → New York,
one way, 620 kg:

| Use | Reference point | Value | Source | Example |
|---|---|---|---|---|
| Meaning line and first bar | Yearly personal budget compatible with 1.5 °C, 2030 | 1.7 t CO2e per person (1.1 t 2035, 0.3 t 2050); lifestyle (household consumption) footprint, all Kyoto gases | Hot or Cool Institute, "A Climate for Sufficiency: 1.5-Degree Lifestyles Report (2025 Update)", Fig. ES3 and p. 29; replaces the 2021 targets (2.5 t in 2030). Figures cited with attribution, charts not reused (no open licence) | "This flight uses your climate budget until May 13." (36 %) |
| Bar | Average person worldwide, per year | 6.6 t CO2e (all greenhouse gases, excluding land use, AR5 GWP-100) | EDGAR (EU JRC) 2025 report, 2024 data (the 2026 report gives the same value for 2025); CC BY 4.0 | 9 % |
| Distance in words | Driving alone in an average car | 0.21 kg CO2e per km (0.166 fuel burned + 0.044 fuel production, per vehicle-km) | UK Government GHG conversion factors 2026, average car, unknown fuel; Open Government Licence v3.0 | about 2,900 km |
| Later | Average person in the visitor's country (from the page locale, never from IP) | per country | EDGAR | — |

- The "?" of the bars states the scope of each honestly: country averages count emissions where they occur and
  exclude aviation's high-altitude effects, while the flight number includes them.
- The car factor covers fuel burned plus fuel production, like the flight, but the flight number adds
  high-altitude effects; the "?" of the car says so. Update the year of each value with the
  methodology version, not silently.
- Not used: trees, phone charges, meals — values vary too much to be defensible.

## Map

- A drawn globe without zoom: coastlines, large lakes and borders from Natural Earth (architecture
  A8). A map people can move and zoom comes with the trip planner.
- We look at the globe from the south of the route, so that the horizon and the sky are behind it.
  A shorter flight comes closer, and the picture is then in the window of an airplane. A route
  that does not fit on one side of the globe is on a flat map in the same colors, also in the window
  when the edge of the map would be cut off.
- The raised curve is a drawing, the shadow below it is the shortest way. The caption gives the
  shortest distance and says that aircraft usually fly a little farther.
- Recognized borders are solid lines, disputed ones dashed. Which are which follows the ISO view of
  Natural Earth, plus four borders from its file of disputed areas (`data-pipeline/map/`).
- The globe is supporting, not required: the result is fully usable without it (and for screen
  readers). The one on the landing page is drawn when the site is built and needs no code to load.

## Visual tone

"Above the clouds" (2026-12-29, chosen from three directions; replaces the calm navy look):

- **A bright sky** on top of every page, tall on the landing page, the planner and the page for wrong
  addresses, at night in the dark theme, with stars. White cards with large round corners lie on it.
- **One picture per page:** the globe with the flight. The number of a result is the largest thing
  on its page.
- **Facts stay factual:** no red-alarm colors and no guilt; coral marks the flight and the
  high-altitude effects only. Charts are safe for color-blind readers and work in both themes.
- **Typeface:** Hanken Grotesk (SIL Open Font License 1.1), served from our own site (D7).
- **Contrast first:** text meets WCAG AA (4.5:1) on the sky as well as on the cards. The exact
  colors are the tokens in `web/src/styles/global.css`.

### Alignment

- What is in one card or window has the same left and right edges, icons included.
- Buttons that act on a card, form or window are at its right edge, the main one last. A single
  button that answers a message, such as "Calculate a flight", stays below its text.
- The "?" of the texts next to a big number are in one column; after a short label it stays next to
  the label.

### Motion

| What | Where | How long |
|---|---|---|
| The globe fades in, the flight is drawn and the airplane follows it | Result | Once, 0.6 s and 2.4 s |
| The flight is drawn; then the airplane flies there and back and the clouds drift | Landing page | Until paused with the button on the globe, or out of view |
| One page fades into the next; back to the landing page, the globe moves into its place | Where the browser supports it | As the browser has it; the globe 0.5 s |
| The number rises | Result | Once, 0.5 s |
| The picture for sharing rises | Share window | Once, 0.4 s |

The motion itself is CSS, and none of it runs when the system asks for less motion.

## Internationalisation (UX side)

- English is the reference. Czech (2026-12-27), German (2026-12-28, with "Sie"), Spanish
  (2026-12-28, with "tú" and words that are usual in both Spain and Latin America), French
  (2026-12-28, with "vous") and Brazilian Portuguese (2026-12-28, with "você") are done: all
  languages planned before publishing.
- The language button in the header lists every language by its own name and keeps the page and the
  trip; fields that are not submitted yet are lost, as with any other link. The start page `/` opens
  the language chosen before, else the first one the browser asks for that we have, whatever its
  region: European Portuguese opens the Brazilian pages. Every other address opens in its own
  language, so a shared link never changes.
- Translations are made with AI and proofread in a second, independent pass. Until a native speaker
  has read one, every page of it says so and links the English version (`web/src/i18n/locales.ts`).
- No sentence may need a plural form: "Passengers: 3", not "3 passengers". A name filled into a
  sentence stands where it needs no inflection: "With a stop: Amsterdam", if a language needs it.
- Cities have their name in the page language ("Praha (PRG)"), the English one where none is known
  or the local one is hardly used; the search accepts both, also with ae, oe and ue for umlauts, with
  "St" and "Ste" for "Saint" and "Sainte", with an article or a word such as "island of", and the
  usual names of countries and regions.
  Airport names stay in English.
- Form of address, in translations: speak to the user about their trip and their choices ("your
  trip", "choose an airport"); state impersonally how the calculation works and what a number means
  ("the emissions of producing the fuel are added"); say "we" for our decisions, for promises and for
  what we do not know ("we do not know which aircraft flies this route"). The English text may say
  "we" for a step of the calculation; a translation does not follow it there.
- Titles of sources stay in their original language.
- Texts write CO₂ and CO₂e, "CO₂ equivalent", with a subscript 2. A line below the first main
  number of a page says what CO₂e means, as most people do not know the "e". The space between a
  number and its unit is a no-break space; in French also the one before : ; ? ! % and inside « ».
- Units: metric by default, imperial as a display preference; kg/t switch at a consistent
  threshold in every locale.
- Every page is checked at 360 px in a new language. A long word that makes a table too wide gets an
  optional hyphen (`&shy;`).
- Avoid text in images; allow 30–40% string expansion; test with a pseudo-locale in CI.

## My flights

A tracker for the visitor's own flights, without an account (decided 2026-12-27; a login follows only
if people use it).

- **Adding:** "Add to my flights" below a result asks for the date, filled in with today. A return
  trip becomes two flights with their own dates, so a trip over New Year counts in both years.
- **By year:** total, range and the same budget sentence and months as a result, then the flights.
  The first total has the line on CO₂e below it. Each flight can be opened in the planner, moved to
  another date or deleted, with Undo.
- **One person, one method:** always one passenger, the current methodology and data, and the
  recommended high-altitude value, whatever the link of the result had. Otherwise years could not be
  compared. The page says so, and that old flights are likely underestimated.
- **Kept in the browser only:** the page says that browsers can delete the list and offers export to
  a file and import. An import adds to the list and never replaces it.

## Support and funding

Routeprint is funded by its author and by **individual support only, through
[Ko-fi](https://ko-fi.com/menionasamm)**. No company sponsorship, no advertising — one airline or
offset-seller sponsor would undermine trust in every number on the site.

| Placement | Content |
|---|---|
| Footer, every page except the one for wrong addresses | "Support Routeprint" link to that part of About, same weight as other footer links |
| About → "How Routeprint is funded" | Who pays, the individual-only policy, the only link to our Ko-fi page; running costs and income once the site is published |
| End of the explain view | One line: "This calculation is free, and its methodology is public. Support Routeprint" |

- **Never** next to the result number or the share button, never in a popup or modal, no reminders
  after N visits. Next to a footprint figure, any money button reads as "compensate your flight".
- The other links lead to About rather than to Ko-fi, so that everyone reads the policy first. No
  Ko-fi button or widget: it would send a request to Ko-fi from our pages.
- Wording: "Support Routeprint", not "Donate". About states that support goes toward the website and
  does not offset the flight; Privacy states what we see of a supporter.
- Ways to help without money sit alongside: star on GitHub, share a result, report a data error.

## Out of scope for v1

- Accounts and syncing flights between devices (My flights is kept in one browser).
- Offsets of any kind.
- Rail, bus, car (phase 3); map trip planner (phase 4).
- Life-cycle layer (phase 2).

## Open decisions

| # | Question | Proposal |
|---|---|---|
| D1 | Default display: one-way or return? | **Decided: one way** as the default; return is one tap away and doubles the trip |
| D2 | Unit of the number for long trips: kg or t? | kg below 1,000, t above, consistently. Round to two significant figures first, then pick the unit (995 kg → "1 t"). A range uses the unit of its upper end ("420 kg – 1.1 t" becomes "0.42–1.1 t"), written as usual in the language |
| D3 | Which context reference points? | **Decided** (2026-12-25, see "Context and comparisons"): 1.5 °C personal budget 1.7 t in 2030 (Hot or Cool 2025) for the meaning line; a bar for the global average person (6.6 t, EDGAR), average-car kilometres in words (0.21 kg/km, UK Government 2026); the visitor's country later |
| D4 | High-estimate label for non-CO2 3.0 | **Decided: "High"** as the short switch label; the full wording sits behind its "?" |
| D5 | Logo, typeface and exact colour tokens | **Decided** (2026-12-29): "Above the clouds" with Hanken Grotesk, see "Visual tone"; the logo stays |
| D6 | Page structure for the calculator | **Decided: B** (after the prototype, 2026-11-14). Landing with intro + From → To + CTA, leading to a separate planner page with result, map and levers. The user is not overwhelmed at the start; the landing stays fast, without map code (since 2026-12-29 with a drawn globe); the planner page is the share target. |
| D7 | What "No tracking" promises | **Decided** (2026-11-14): no analytics, no cookies, no third-party requests (fonts and map data self-hosted); only the hosting provider's request logs, described on the Privacy page with their retention. **Agreed** (2026-12-29): for basic statistics, only counters of views per page and language made from these logs, without storing the logs; the Privacy page says so before they start. **Postponed** (2026-12-29) until the backend, as they need a billing account; the site starts without them |
