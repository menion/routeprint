# Routeprint

**[routeprint.org](https://routeprint.org)** – a transparent travel carbon footprint calculator:
every number has a cited source or a stated reason. Flights come first; rail, road and a map-based
trip planner will follow.

**Status:** online since 2026-12-29, in six languages. The calculation is in [engine/](engine/), the
website in [web/](web/), the numbers with their sources in [methodology/](methodology/).

## Why

Flight footprint calculators disagree by a factor of about 2.5 for the same trip, mostly because of
hidden assumptions about non-CO2 effects, distance and allocation. Routeprint shows the range,
puts those assumptions on the surface as switchable, cited parameters, and explains every step of
the calculation. No offsets, no affiliate links.

## Documentation

| Document | Content |
|---|---|
| [Landscape review](docs/flight-footprint-landscape.md) | Existing calculators, why they diverge, where Routeprint fits |
| [Architecture](docs/architecture.md) | Engine, methodology as data, reference data, growth path, decisions |
| [Design](docs/design.md) | Audience, principles, core flow, explain view, open design questions |
| [Prototype prompt](docs/prototype-prompt.md) | Brief for a design tool to produce the first clickable UI prototype |
| [Prototype](prototype/README.md) | Source of the clickable UI prototype: design tokens, components, mock interactions |

## Development

Node 26. From the repository root:

| Command | What it does |
|---|---|
| `npm ci` | Install |
| `npm run dev` | Website on http://localhost:4321 |
| `npm test`, `npm run typecheck`, `npm run build` | What CI runs, besides the REUSE licence check |

## Publishing

The site is served by Firebase Hosting: rules in [firebase.json](firebase.json), project in
[.firebaserc](.firebaserc). With the [Firebase CLI](https://firebase.google.com/docs/cli), from the
repository root:

| Command | What it does |
|---|---|
| `npm run build` | Builds the site into `web/dist` |
| `firebase emulators:start --only hosting --project demo-routeprint` | The built site on http://localhost:5000 with the redirects and headers of the hosting; needs no account |
| `firebase hosting:channel:deploy preview` | Puts it on a temporary address to try it |
| `firebase deploy --only hosting` | Publishes it |

`npm run dev` has no security policy, so a new script or style has to be tried in a build.

## Licence

- Code: [Apache-2.0](LICENSE)
- Documentation and own text content: [CC BY 4.0](LICENSES/CC-BY-4.0.txt)
- Data files derived from Google Travel Impact Model figures:
  [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt)
- Airport data from OurAirports, names of cities and regions from Wikidata and map outlines from
  Natural Earth:
  [CC0 1.0](LICENSES/CC0-1.0.txt)

Per-path licensing follows the [REUSE](https://reuse.software/) convention; see
[REUSE.toml](REUSE.toml).
