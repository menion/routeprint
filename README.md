# Routeprint

**[routeprint.org](https://routeprint.org)** shows how much a flight warms the climate, with a cited
source or a stated reason behind every number.

[![Routeprint: a flight from Prague to New York on a globe](web/public/preview.png)](https://routeprint.org)

- **A range, not false precision.** Contrails and other high-altitude effects are the largest
  uncertainty, so they are a visible choice: CO₂ only, recommended or high.
- **Every step is shown**, from the distance to the share of one seat, with its source.
- **What would change it:** cabin, a stop, a newer aircraft, next to a yearly climate budget.
- **No tracking, no ads, no offsets.** The calculation runs in the browser.
- **Six languages:** English, Czech, German, Spanish, French and Brazilian Portuguese.

Flight calculators can disagree by a factor of about 2.5 for the same trip, mostly because of
assumptions they do not show ([review of existing calculators](docs/flight-footprint-landscape.md)).

## How the number is made

1. Shortest distance between the airports, plus 5.2% for detours.
2. Fuel for that distance, from tables simulated for each aircraft type.
3. The share of one passenger, by cargo, occupied seats and the space of the cabin.
4. CO₂ from burning the fuel, and the emissions of producing it.
5. High-altitude effects, as a multiple of the CO₂ from burning.

The values are in [methodology/](methodology/), explained on [How it
works](https://routeprint.org/en/how-it-works), and [compared with Google's
figures](docs/validation.md).

## Documentation

| Document | Content |
|---|---|
| [Architecture](docs/architecture.md) | How the calculation, the data and the site work, and why |
| [Design](docs/design.md) | Rules for the pages, texts and languages |
| [Validation](docs/validation.md) | Our results next to Google's Travel Impact Model |
| [Roadmap](docs/roadmap.md) | What is planned and what is open |
| [Landscape review](docs/flight-footprint-landscape.md) | Existing calculators and why they disagree |

## Repository

| Folder | Content |
|---|---|
| [engine/](engine/) | The calculation, plain TypeScript without dependencies |
| [web/](web/) | The site (Astro, Preact) and its data files in `web/public/data/` |
| [methodology/](methodology/), [sources/](sources/) | Values by version, and the bibliography |
| [content/](content/) | Texts of the pages in each language |
| [data-pipeline/](data-pipeline/) | Python scripts that build the data files; each says how to run it |

## Development

Node 26. From the repository root:

| Command | What it does |
|---|---|
| `npm ci` | Installs |
| `npm run dev` | Site on http://localhost:4321, without the security policy: try new scripts and styles in a build |
| `npm test`, `npm run typecheck`, `npm run build` | What CI runs, besides the REUSE license check |

## Publishing

Firebase Hosting serves `web/dist`: rules in [firebase.json](firebase.json), project in
[.firebaserc](.firebaserc). After `npm run build`, with the [Firebase
CLI](https://firebase.google.com/docs/cli):

| Command | What it does |
|---|---|
| `firebase emulators:start --only hosting --project demo-routeprint` | The build on http://localhost:5000 with the redirects and headers of the hosting; needs no account |
| `firebase hosting:channel:deploy preview` | Puts it on a temporary address |
| `firebase deploy --only hosting` | Publishes it |

## Help

- [Report a mistake](https://github.com/menion/routeprint/issues) in a number, a source or a text.
- Read a translation as a native speaker: German, Spanish, French and Portuguese are made with AI
  and not checked yet.
- [Support the project on Ko-fi](https://ko-fi.com/menionasamm), individuals only.

## License

| What | License |
|---|---|
| Code | [Apache-2.0](LICENSE) |
| Documentation and texts | [CC BY 4.0](LICENSES/CC-BY-4.0.txt) |
| Airports (OurAirports), names of cities and regions (Wikidata), map outlines (Natural Earth) | [CC0 1.0](LICENSES/CC0-1.0.txt) |
| Comparison figures from Google's Travel Impact Model | [CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt) |

[REUSE.toml](REUSE.toml) has the license of every path, after the [REUSE](https://reuse.software/)
convention.
