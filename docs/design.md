# Routeprint — design

Rules for what a person sees and reads: an honest footprint in seconds, and the way to every detail
behind it.

Owner: Menion. How it is built: [architecture.md](architecture.md). Plans: [roadmap.md](roadmap.md).

## Audience

| Who | Wants | Gets |
|---|---|---|
| **Everyday traveler (first)** | "How bad is this trip, and what can I do about it?" | Result, sentence, what changes it |
| Curious or skeptical reader | "Why should I trust this number?" | "?" next to everything, the calculation |
| Journalist, teacher, researcher | Figures to cite and repeat | Links that never change, How it works, Sources |

The site is for common users, not for scientists. Depth is one tap away, never in the way:

1. **Answer:** one number, its range, one sentence of meaning.
2. **"?"** next to a number or control: two or three plain sentences and the source.
3. **"How is this calculated?":** every step with its value and source.
4. **How it works, Sources and the repository:** everything.

Levels 1 and 2 avoid technical words: "contrails and other high-altitude effects", not "non-CO₂ ERF
multiplier".

## Principles

1. **Answer first, depth on demand.**
2. **A range, not false precision.** Two significant figures, with the range next to them; exact
   values only in the calculation.
3. **Every number has a source or a reason**, also in comparisons and charts, one tap away.
4. **Assumptions are on the surface.** The choice for high-altitude effects is a visible control.
5. **Neutral voice.** No guilt, no greenwashing, no offsets.
6. **Works for everyone.** Phones first, keyboard and screen readers (WCAG 2.2 AA), light and dark.
7. **Modern, but fast.** Few and small animations, none when the system asks for less motion.
8. **Shareable.** The address holds the trip; every result can be sent and repeated.

### Speed

| What | Goal |
|---|---|
| Largest content visible, mid-range phone on 4G | < 2.0 s |
| JavaScript on the landing page | < 50 KB gzip |
| JavaScript on the result page, without the map | < 120 KB gzip |
| Data the result waits for | < 100 KB gzip |
| Map code and outlines | < 100 KB gzip, after the result |
| Lighthouse, speed and accessibility | ≥ 95 |

Measured on the real hosting with Lighthouse 13.9.1 on a simulated phone (2026-12-29): accessibility
100; speed 100 on the landing page and My flights, but only 87–90 on the result page, where the map
keeps the phone busy after the result shows at 1.6–2.3 s.

## Pages

| Page | Purpose |
|---|---|
| Landing | From, To and a button; trip type, cabin and passengers with defaults (one way, economy, 1) in a smaller row. The globe is drawn when the site is built |
| Result (`/flight`) | Answer, globe, details with the calculation, what changes this, in context. Links lead here |
| My flights | The visitor's own flights by year |
| How it works | The method in plain words, with every value filled in from the methodology files |
| Sources | Every source, what it is used for and its license |
| About | Why it exists, with two charts, and how it is funded. Texts of the charts are in the message catalogs, values in `web/src/aboutCharts.ts` |
| Privacy | What "No tracking" means, and what the hosting still sees |
| Wrong address | One page for all, in the language the address starts with |

- The menu has My flights, How it works, Sources and About; the footer adds Privacy, the source code
  and "Support Routeprint", and says "Methodology 2026.1 · data version 2026.12 · No offsets · No
  tracking".
- On phones the menu is in a second row. The Tab key follows it only where the browser supports
  `reading-flow` (accepted).

## Result

| Part | Rule |
|---|---|
| Number | The largest thing on the page, with unit, "per passenger" and one way or return; a line below says what CO₂e means |
| "How much is that?" | A button that opens two everyday examples, see below |
| Sentence | Compares it with the yearly climate budget: until which day it lasts, or how many budgets the trip takes |
| Range | From CO₂ only to the high estimate, never hidden |
| Year | Twelve months, filled up to that day |
| Choice | "CO₂ only · Recommended · High" |
| Parts | A bar for burning, producing and high-altitude effects; the life cycle is listed as "not counted yet" |
| Notes | What was assumed: the aircraft, or a cabin the aircraft does not have |

- **Units:** kg below 1,000, else t, rounded first (995 kg is "1 t"). A range uses the unit of its
  upper end: "0.42–1.1 t".
- **Order on phones** is the order in the page, so that the Tab key follows it.
- **Edit trip** opens the form in place; "What changes this" is hidden meanwhile, as trying a change
  would lose what was typed.
- **Airport search** takes cities, airports, codes, countries, regions and islands, in the page
  language or English, with small typing mistakes. A region with the name of a larger city comes
  after that city.

### What changes this

Sorted by the size of the effect for this trip, each with the new value, the change in percent and a
"?" that explains it.

- **Cabin:** the others without First, which is never better than Business. Changes below 0.5% are
  left out.
- **Stop:** one large airport with the shortest way, at most 25% longer, each flight at least 300
  km, from a hand-picked list (`web/src/levers.ts`). It is an example, not a claim about flights on
  offer.
- **Direct flight, return or one way.**
- **Newer aircraft:** only when the whole trip uses one type and there is data for its successor
  (A320, 737-800). It does not claim who flies the route. A chosen aircraft shows the way back to
  the typical one.
- **Hidden:** an example stop that looks better, when that can come from our assumptions: another
  typical aircraft on the shorter flights, or a direct flight beyond the fuel data. Real savings
  stay, on very long flights that burn fuel to carry fuel.
- **Also hidden:** a direct flight that looks worse, when it gets another typical aircraft. A
  business seat counts for more on a wide-body, which says nothing about flying direct.
- An arrow opens the changed trip as a new step in the browser history, in the same versions.

### In context

Values are in `methodology/<version>/context.yaml`, so they are versioned with the calculation.

| Comparison | Value | Source |
|---|---|---|
| One person's yearly climate budget for 1.5 °C, 2030 | 1.7 t CO₂e | Hot or Cool Institute 2025, Fig. ES3 and p. 29: everything a household consumes |
| Average person worldwide, 2024 | 6.6 t CO₂e | EDGAR 2025: all greenhouse gases, without land use |

- Only sourced comparisons, each with its year. The "?" says where the scopes differ: these values
  leave out high-altitude effects, our number includes them.
- No trees, phone charges or meals: their values vary too much to defend.

### How much is that?

A button right below the number, for people whom tonnes tell nothing. It opens two examples:

| Example | Value | Source |
|---|---|---|
| Driving an average gasoline SUV | 0.246 kg CO₂e per km, 9.2 liters per 100 km | UK Government 2026 |
| A hot bath, water heated with gas | 0.69 kg CO₂e: 73 liters from 13 to 41 °C, boiler without a hot water tank, with an estimated efficiency of 73% | UK Government 2026, GASTEC at CRE 2009 |

- Two, not more: one for people who drive, one for everybody. In a longer list, people compare the
  examples instead of understanding their flight.
- Never a time of driving ("6 months"), as everybody drives a different distance.
- The boiler is the weakest value: an estimate from a field trial with large differences between
  homes. With a hot water tank, a bath takes much more gas, so fewer baths equal a flight.

### Calculation

Opens from "How is this calculated?", from a "?" and with `#explain`. It is made from the steps of
the engine, so it cannot differ from the result. Fuel always has its two parts, so that the cost of
a short flight is visible.

## Sharing

- **Share** opens a window with a picture of the trip and two buttons, for the picture and the link.
  Where the system has a share menu for it (phones), the picture goes out together with the link;
  elsewhere it is saved and the link is copied.
- **The picture** (1080 × 1350, always light) has the route, the number with cabin and range, the
  sentence and the globe, and says when the choice for high-altitude effects is not the recommended
  one. The browser draws it (`web/src/picture.ts`); nothing about the trip is sent anywhere.
- **In chats and networks** a link shows title and description of the page and one picture for all
  (`web/public/preview.png`, made with `web/src/previewPicture.ts`). The page with a trip has
  neutral texts for whoever gets the link, and neither `og:url` nor `canonical`: a network could
  then drop the trip.

## Being found

- Titles for search results (`pageTitle`) use the words people search for; headings stay short. Each
  page has its own description.
- `sitemap.xml` has every page, `robots.txt` lets every robot in, also those of AI services, and the
  start pages describe the calculator for machines (`StructuredData.astro`). Google Search Console
  is set up.
- Left out: keywords, which Google does not use, and `llms.txt`, which it ignores (2026-12-29).

## Look

"Above the clouds" (2026-12-29):

- **A bright sky** on top of every page, with stars in the dark theme, and white cards with large
  round corners on it. It is tall on the landing page, the result and the page for wrong addresses.
- **One picture per page:** the globe with the flight.
- **No alarm:** no warning reds; coral marks the flight and the high-altitude effects only. Charts
  are safe for color-blind readers.
- **Font:** Hanken Grotesk, from our own site. Colors are the tokens in `web/src/styles/global.css`;
  text has at least 4.5:1 contrast on sky and cards.
- **Alignment:** what is in one card has the same edges, icons included. Buttons that finish
  something are at the right edge, the main one last; a single button that answers a message stays
  below its text. The "?" of texts next to a big number are in one column; after a short label it
  stays next to the label.

**Globe:** we look from the south, so that horizon and sky are behind the route. A shorter flight
comes closer and is seen through the window of an airplane; a route that does not fit on one side of
the globe is on a flat map. Recognized borders are solid, disputed ones dashed, after the ISO view
of Natural Earth with four borders from its file of disputed areas. The result works without the
globe.

| Motion | Where | How long |
|---|---|---|
| Globe fades in, flight is drawn, airplane follows | Result | Once, 0.6 and 2.4 s |
| Airplane flies there and back, clouds drift | Landing | Until paused, or out of view |
| Pages fade into each other, the globe moves into place | Where supported | Globe 0.5 s |
| Number and share picture rise | Result, share window | Once, 0.5 and 0.4 s |

## Languages

| Language | Form of address | Read by a native speaker |
|---|---|---|
| English (reference) | you | — |
| Czech | vy | Yes |
| German | Sie | Not yet |
| Spanish, for Spain and Latin America | tú | Not yet |
| French | vous | Not yet |
| Portuguese (Brazil) | você | Not yet |

- Translations are made with AI and proofread in a second pass. Until a native speaker has read one,
  every page of it says so and links the English version.
- **The start address** opens the language chosen before, else the first one the browser asks for,
  without its region. Every other address keeps its language, and the menu keeps page and trip.
- **Who speaks:** talk to the user about their trip and choices; describe the calculation
  impersonally; say "we" for our decisions, promises and what we do not know. English may say "we"
  for a step of the calculation, a translation does not follow it there.
- **No plural forms:** "Passengers: 3". A name in a sentence stands where it needs no inflection.
- **City names** in the page language, or English where the local one is unknown or hardly used.
  Airport names and titles of sources stay as they are.
- CO₂ and CO₂e have a subscript 2. Numbers and units are joined by a no-break space, in French also
  before : ; ? ! % and inside « ».
- Layout uses logical CSS properties and leaves room for texts 30–40% longer than English; no image
  file holds text to translate.
- A new language is checked at 360 px; long words in tables get an optional hyphen (`&shy;`).

## My flights

- "Add to my flights" asks for the date. A return becomes two flights with their own dates, so a
  trip over New Year counts in both years.
- Each year has its total, range, sentence and months. Flights can be opened, moved to another date
  or deleted, with Undo.
- Always one passenger, the current methodology and the recommended high-altitude value; otherwise
  years could not be compared. The page says so, and that old flights are likely underestimated.
- The list stays in the browser. The page says that browsers can delete it and offers export and
  import; an import adds and never replaces.

## Support and funding

The author pays, and only **individuals** can support the site, through
[Ko-fi](https://ko-fi.com/menionasamm). One airline or offset seller as a sponsor would undermine
every number.

- "Support Routeprint", not "Donate": in the footer, at the end of the calculation and on About,
  where the policy comes before the link.
- **Never** next to the result or the share button, never in a popup. Next to a footprint, a money
  button reads as "compensate your flight". No Ko-fi widget, as it would send requests there.
- Ways to help without money stand next to it.

## Decisions

| # | Question | Decision |
|---|---|---|
| D0 | Name | Routeprint, as it fits every kind of travel. "Wayprint" was rejected: a travel product uses it (2026-11-05) |
| D1 | One way or return by default | One way; return is one tap away |
| D2 | kg or t | kg below 1,000, else t, after rounding to two figures |
| D3 | What to compare with | Climate budget for 1.5 °C and average person (2026-12-25); a gasoline SUV and a hot bath behind a button instead of the average car, as tonnes said nothing to the first test user (2026-12-29) |
| D4 | Name of the 3.0 value | "High", explained behind the "?" |
| D5 | Look | "Above the clouds" with Hanken Grotesk (2026-12-29) |
| D6 | One page or two | Two: a light landing page and a result page, which is the one people share (2026-11-14) |
| D7 | What "No tracking" promises | No analytics, no cookies, no requests to other companies; only the logs of the hosting, described on the Privacy page (2026-11-14). Counters of views may come later ([roadmap.md](roadmap.md)) |
