import { fetchJson } from './fetchJson';
import { DEFAULT_LOCALE } from './i18n/locales';
import { DATA_VERSION } from './versions';

/** Columns of airports.json: code, name, city, country, rank (0 = large), other names. */
export type AirportRow = [string, string, string, string, number, string];

/** City names in another language by airport code, only where they differ from the English ones. */
export type CityNames = Record<string, string>;

/** The airports of a region or island, "CIY CTA", its name in the page language and in English. */
export type RegionRow = [string, ...string[]];

export interface Airport {
  code: string;
  name: string;
  /** City in the page language and code, "Praha (PRG)"; the airport name if there is no city. */
  label: string;
  country: string;
  rank: number;
  /** City in both languages, airport name and other names, also with ae, oe and ue for umlauts. */
  placeNames: string[];
  search: {
    code: string;
    /** In the page language, also with ae, oe and ue for umlauts, and in English. */
    cities: string[];
    title: string;
    others: string;
    countries: string[];
    /** As they are written, in lower case: "omã", which is not the code OMA. */
    countryNames: string[];
    /** Regions and islands, with the points for their whole name. */
    regions: Map<string, number>;
    all: string;
    allWithRegions: string;
  };
}

// Letters that Unicode does not split into a base letter and an accent.
const LETTERS: Record<string, string> = {
  ß: 'ss', æ: 'ae', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ə: 'a',
};

// "D.C.", which is searched as one word.
const ABBREVIATION = /(^|[^\p{L}\p{N}])((?:\p{L}\.)+(?:\p{L}(?![\p{L}\p{N}]))?)/gu;

// "St. John's" and "Ste-Lucie"; a last "st" can be an unfinished word.
const SAINT = /(^| )st(?=e? )/g;

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[ßæøłđðþıə]/g, (letter) => LETTERS[letter]!)
    .replace(/['’]/g, '')
    .replace(ABBREVIATION, (_, before: string, letters: string) => {
      return `${before}${letters.replaceAll('.', '')} `;
    })
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(SAINT, '$1saint');
}

// "Muenchen", typed where a keyboard has no umlauts.
const UMLAUTS: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue' };

/** The name, and how it is written without its umlauts. */
function spellings(name: string): string[] {
  return [...new Set([name, name.replace(/[äöü]/gi, (letter) => UMLAUTS[letter.toLowerCase()]!)])];
}

// Usual names, by language, that Intl does not give.
const COUNTRY_ALIASES: Record<string, Record<string, string[]>> = {
  en: {
    AE: ['UAE'],
    CD: ['Congo', 'DR Congo'],
    CG: ['Congo', 'Republic of the Congo'],
    CI: ['Ivory Coast'],
    CZ: ['Czech Republic'],
    GB: ['UK', 'Great Britain'],
    NL: ['Holland'],
    SK: ['Slovak Republic'],
    SZ: ['Swaziland'],
    TL: ['East Timor'],
    US: ['USA'],
  },
  cs: {
    AE: ['SAE'],
    CD: ['DR Kongo', 'Konžská demokratická republika'],
    CG: ['Konžská republika'],
    CZ: ['Česká republika'],
    GB: ['Velká Británie'],
    NL: ['Holandsko'],
    SK: ['Slovenská republika'],
    SZ: ['Svazijsko'],
  },
  de: {
    AE: ['VAE'],
    BY: ['Weißrussland'],
    CD: ['DR Kongo', 'Demokratische Republik Kongo'],
    CG: ['Republik Kongo'],
    CI: ['Elfenbeinküste'],
    CV: ['Kap Verde', 'Kapverden'],
    CZ: ['Tschechische Republik'],
    GB: ['Großbritannien'],
    MD: ['Moldawien'],
    MK: ['Mazedonien'],
    MM: ['Birma'],
    SK: ['Slowakische Republik'],
    SZ: ['Swasiland'],
    TL: ['Osttimor'],
  },
  es: {
    AE: ['EAU'],
    CD: ['RD Congo'],
    CG: ['República del Congo'],
    CI: ['Costa de Marfil'],
    CZ: ['República Checa'],
    GB: ['Gran Bretaña'],
    KZ: ['Kazajstán'],
    MU: ['Islas Mauricio'],
    MV: ['Islas Maldivas'],
    NL: ['Holanda'],
    SA: ['Arabia Saudita'],
    SK: ['República Eslovaca'],
    SZ: ['Suazilandia'],
    TL: ['Timor Oriental'],
    US: ['EE. UU.', 'EEUU', 'EUA', 'Estados Unidos de América'],
  },
  fr: {
    AE: ['EAU'],
    CD: ['RDC', 'RD Congo', 'République démocratique du Congo'],
    CF: ['Centrafrique'],
    CG: ['République du Congo'],
    CZ: ['République tchèque'],
    GB: ['Grande-Bretagne'],
    GF: ['Guyane'],
    KG: ['Kirghizistan'],
    MU: ['Île Maurice'],
    MV: ['Îles Maldives'],
    NL: ['Hollande'],
    RE: ['Île de la Réunion'],
    SK: ['République slovaque'],
    US: ["États-Unis d'Amérique"],
  },
  'pt-br': {
    AE: ['EAU'],
    BH: ['Bahrein', 'Barém'],
    BJ: ['Benim'],
    CD: ['RDC', 'RD Congo', 'República Democrática do Congo'],
    CZ: ['República Tcheca', 'República Checa'],
    FJ: ['Ilhas Fiji'],
    GB: ['Grã-Bretanha'],
    IR: ['Irão'],
    KW: ['Koweit'],
    MK: ['Macedônia'],
    MU: ['Ilhas Maurício'],
    MV: ['Ilhas Maldivas'],
    NL: ['Holanda'],
    RE: ['Ilha da Reunião'],
    SK: ['República Eslovaca'],
    SZ: ['Suazilândia'],
    TM: ['Turquemenistão'],
    US: ['EUA', 'Estados Unidos da América'],
    VN: ['Vietname'],
  },
};

// Each word is somewhere in the names, but not the text as a whole.
const WORDS_POINTS = 5;
// The whole name of a region goes before a longer name of a city, "Bali" before Balikpapan.
const REGION_POINTS = 1.9;
// Behind the city of the same name and the medium airports that serve it: Westchester before Buffalo.
const REGION_LIKE_CITY_POINTS = 5.6;

// By language, a city that goes before a country of the same name: Granada in Spain and Grenada.
const CITY_BEFORE_COUNTRY: Record<string, string> = { es: 'GRX', fr: 'GRX', 'pt-br': 'GRX' };

function labelOf(code: string, name: string, city: string): string {
  return `${city || name} (${code})`;
}

export function toAirports(
  rows: AirportRow[], locale: string, cityNames: CityNames = {}, regionRows: RegionRow[] = [],
): Airport[] {
  const displayNames = new Intl.DisplayNames(locale, { type: 'region' });
  const english = new Intl.DisplayNames('en', { type: 'region' });
  const countries = new Map<string, { names: string[]; search: string[] }>();
  rows.forEach(([, , , code]) => {
    if (!countries.has(code)) {
      const name = displayNames.of(code) ?? code;
      // The airport names are in English, so people may type the country in English too.
      const aliases = [DEFAULT_LOCALE, locale].flatMap((id) => COUNTRY_ALIASES[id]?.[code] ?? []);
      const names = [name, english.of(code) ?? code, ...aliases];
      countries.set(code, { names, search: [...new Set(names.flatMap(spellings).map(normalize))] });
    }
  });
  // Not the smallest, such as Wales in Alaska.
  const largerCities = new Set(rows.filter(([, , , , rank]) => rank < 2)
    .flatMap(([code, , city]) => [city, cityNames[code] ?? ''].map(normalize)));
  const regionsOf = new Map<string, string[]>();
  regionRows.forEach(([codes, ...written]) => {
    const names = [...new Set(written.flatMap(spellings).map(normalize))];
    codes.split(' ').forEach((code) => {
      regionsOf.set(code, [...regionsOf.get(code) ?? [], ...names]);
    });
  });
  // By country: English city as a word of a text, and its local name.
  const localNames = new Map<string, Map<string, string>>();
  rows.forEach(([code, , city, country]) => {
    const localCity = cityNames[code];
    if (localCity && city) {
      localNames.set(country, (localNames.get(country) ?? new Map<string, string>())
        .set(` ${normalize(city)} `, localCity));
    }
  });
  return rows.map(([code, name, city, countryCode, rank, others]) => {
    const country = countries.get(countryCode)!;
    const localCity = cityNames[code] ?? city;
    const cityNamesHere = [...spellings(localCity), city];
    const cities = [...new Set(cityNamesHere.map(normalize))].filter(Boolean);
    const title = [...cities, normalize(name)].join(' ');
    // Tokyo is among the other names of Narita, so its local name must find Narita too.
    const texts = ` ${title} ${normalize(others)} `;
    const localOthers = [...localNames.get(countryCode) ?? []]
      .filter(([english, local]) => local !== localCity && texts.includes(english))
      .flatMap(([, local]) => spellings(local));
    const regionNames = regionsOf.get(code) ?? [];
    const search = {
      code: normalize(code),
      others: normalize([...spellings(others), ...localOthers].join(' ')),
    };
    const all = ` ${[search.code, title, search.others, ...country.search].filter(Boolean).join(' ')}`;
    return {
      code,
      name,
      label: labelOf(code, name, localCity),
      country: country.names[0]!,
      rank: code === CITY_BEFORE_COUNTRY[locale] ? 0 : rank,
      placeNames: [...cityNamesHere, name, ...others.split(',').flatMap(spellings)],
      search: {
        code: search.code,
        cities,
        title: ` ${title}`,
        others: ` ${search.others}`,
        countries: country.search,
        countryNames: country.names.map((written) => written.toLowerCase()),
        regions: new Map(regionNames.map((region) => {
          return [region, largerCities.has(region) ? REGION_LIKE_CITY_POINTS : REGION_POINTS];
        })),
        all,
        allWithRegions: [all, ...regionNames].join(' '),
      },
    };
  });
}

interface Loaded {
  rows: AirportRow[];
  cityNames: CityNames;
}

const FOLDER = `/data/${DATA_VERSION}`;

let files: Promise<Loaded> | undefined;
let airports: Promise<Airport[]> | undefined;

/** Loads the files once; a failed load is tried again on the next call. */
function loadFiles(locale: string): Promise<Loaded> {
  files ??= Promise.all([
    fetchJson<AirportRow[]>(`${FOLDER}/airports.json`),
    locale === DEFAULT_LOCALE ? {} : fetchJson<CityNames>(`${FOLDER}/cities/${locale}.json`),
  ]).then(([rows, cityNames]) => ({ rows, cityNames })).catch((error: unknown) => {
    files = undefined;
    throw error;
  });
  return files;
}

/** The airports with everything the search needs. */
export function loadAirports(locale: string): Promise<Airport[]> {
  airports ??= Promise.all([
    loadFiles(locale),
    fetchJson<RegionRow[]>(`${FOLDER}/regions/${locale}.json`),
  ]).then(([{ rows, cityNames }, regions]) => {
    return toAirports(rows, locale, cityNames, regions);
  }).catch((error: unknown) => {
    airports = undefined;
    throw error;
  });
  return airports;
}

/** Only the labels by code, without the work of preparing the search. */
export async function loadAirportLabels(locale: string): Promise<Map<string, string>> {
  const { rows, cityNames } = await loadFiles(locale);
  return new Map(rows.map(([code, name, city]) => {
    return [code, labelOf(code, name, cityNames[code] ?? city)];
  }));
}

// French places have an article: "La Guadeloupe", "L'Inde".
const ARTICLE = /^\s*(?:l['’]|(?:la|le|les)\s+)/i;
// "The Azores", "Os Açores"; in any language of the site.
const ANY_ARTICLE = /^\s*(?:l['’]|(?:the|der|die|das|el|la|los|las|le|les|o|a|os|as)\s+)/i;
// "Ilha da Madeira", "Región de Murcia", "Shetland Islands".
const KIND_BEFORE = new RegExp([
  /^\s*(?:(?:islands?|isles?)\s+of|ostrovy?|inseln?|islas?|[iî]les?|ilhas?|(?:region|región|région|região)(?=\s+d))/,
  /\s+(?:(?:de la|del|de|da|do|dos|das)\s+|d['’])?/,
].map(({ source }) => source).join(''), 'i');
const KIND_AFTER = / (?:islands?|isles|ostrovy?|inseln?)$/i;

/** What a typed place may be called: without its article, then also without "island of". */
function shorterNames(text: string): string[] {
  // One space each: KIND_AFTER would be slow on a long run of them.
  const name = text.trim().replace(/[\s-]+/g, ' ').replace(ANY_ARTICLE, '');
  const names = [name, name.replace(KIND_BEFORE, '').replace(KIND_AFTER, '')].map(normalize);
  return [...new Set(names)].filter((short) => short.length > 1 && short !== normalize(text));
}

/** How well an airport fits, 0 is best; undefined when it does not match. */
function score(
  { search }: Airport, query: string, country: string, shorter: string[], canBeCode: boolean,
): number | undefined {
  if (canBeCode && search.code === query) {
    return 0;
  }
  if (search.cities.includes(query)) {
    return 1;
  }
  // After a city: Salvador is in Brazil. In the country, airports named after it go first: Mexico City.
  if (search.countries.includes(country)) {
    // In any language: "Mexiko" is Mexico City too.
    return search.countries.some((name) => `${search.title}${search.others}`.includes(` ${name}`))
      ? 1.2 : 1.4;
  }
  // Sicily, also "La Sicile" and "Isla de Sicilia"; the North Island has its kind in the name.
  const region = [query, ...shorter].find((name) => search.regions.has(name));
  const regionPoints = region === undefined ? undefined : search.regions.get(region);
  if (regionPoints === REGION_POINTS) {
    return regionPoints;
  }
  if (search.cities.some((city) => city.startsWith(query))) {
    return 2;
  }
  if (search.title.includes(` ${query}`)) {
    return 3;
  }
  if (search.others.includes(` ${query}`)) {
    return 4;
  }
  if (regionPoints !== undefined) {
    return regionPoints;
  }
  const words = query.split(' ');
  const hasWords = (all: string) => words.every((word, i) => {
    // The "da" of "Estados Unidos da América" is not the start of Da Lat.
    const text = i === 0 && /^d[aeo]$/.test(word) ? `${search.title}${search.others}` : all;
    return text.includes(` ${word}`);
  });
  if (hasWords(search.all)) {
    return WORDS_POINTS;
  }
  if ([...search.regions.keys()].some((name) => name.startsWith(query))) {
    return WORDS_POINTS + 0.1;
  }
  // "Jammu, India" is the city before Srinagar, a larger airport in the region.
  return hasWords(search.allWithRegions) ? WORDS_POINTS + 3.1 : undefined;
}

/** Edit distances from a to each start of b; swapping two neighboring letters is one typo. */
function typosToStarts(a: string, b: string): number[] {
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, beforePrevious[j - 2]! + 1);
      }
      row.push(cost);
    }
    beforePrevious = previous;
    previous = row;
  }
  return previous;
}

function allowedTypos(word: string): number {
  return word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
}

/** Fewest typos that turn a possibly unfinished word into the candidate; Infinity above allowed. */
function typosToStart(word: string, candidate: string, allowed: number): number {
  if (allowed === 0) {
    return candidate.startsWith(word) ? 0 : Infinity;
  }
  // Comparing lengths first skips most of the slow comparisons.
  if (candidate.length < word.length - allowed) {
    return Infinity;
  }
  // A missing or extra letter makes the matching start longer or shorter than the word.
  const distances = typosToStarts(word, candidate.slice(0, word.length + allowed));
  const best = Math.min(...distances.slice(word.length - allowed));
  return best <= allowed ? best : Infinity;
}

/** Like score, but each word may have a typo: one from 4 letters, two from 8. */
function typoScore({ search }: Airport, query: string, words: string[]): number | undefined {
  const candidates = search.all.trim().split(' ');
  const regionWords = [...search.regions.keys()].flatMap((name) => name.split(' '));
  let isInRegion = false;
  let total = 0;
  let allowedTotal = 0;
  for (const word of words) {
    const allowed = allowedTypos(word);
    const fewest = (all: string[]) => {
      return Math.min(...all.map((candidate) => typosToStart(word, candidate, allowed)));
    };
    let best = fewest(candidates);
    if (best === Infinity) {
      best = fewest(regionWords);
      isInRegion = true;
    }
    if (best === Infinity) {
      return undefined;
    }
    total += best;
    allowedTotal += allowed;
  }
  // "Londno" means London rather than East London.
  const isCityStart = search.cities.some((city) => {
    return typosToStart(query, city, allowedTotal) !== Infinity;
  });
  // "Jersy" means Jersey rather than New Jersey.
  return total + (isCityStart ? 0 : 1) + (isInRegion ? 1 : 0);
}

/** The best matches for what someone typed; typos count only when nothing else matches. */
export function searchAirports(airports: Airport[], text: string, limit = 8): Airport[] {
  const query = normalize(text);
  if (query.length < 2) {
    return [];
  }
  const words = query.split(' ');
  const bare = normalize(text.replace(ARTICLE, ''));
  const shorter = shorterNames(text);
  // "Kiš" is a city, not the code KIS; "EUA" is the United States in Portuguese.
  const isCountry = airports.some(({ search }) => search.countryNames.includes(query));
  const canBeCode = text.trim().toLowerCase() === query && !isCountry;
  // The airports called La Florida go before those in Florida.
  const isRegionWithArticle = bare !== query && airports.some(({ search }) => search.regions.has(bare));
  // Size counts too: a large airport matching in its name goes before a heliport in the right city.
  const order = ({ airport, points }: { airport: Airport; points: number }): number => {
    const isCode = canBeCode && airport.search.code === query;
    if (isCode || (isRegionWithArticle && airport.search.title.includes(` ${query}`))) {
      return -1;
    }
    return points + airport.rank * 1.5;
  };
  const rate = (rater: (airport: Airport) => number | undefined) => {
    return airports
      .map((airport) => ({ airport, points: rater(airport) }))
      .filter((match): match is { airport: Airport; points: number } => match.points !== undefined)
      .sort((a, b) => order(a) - order(b));
  };
  const find = (name: string, isCodeAllowed = canBeCode) => {
    // "London St" is the start of Stansted, "Sault Ste" of Sainte.
    const readings = [...new Set([name, name.replace(/(^| )st(?=e?$)/, '$1saint')])];
    return rate((airport) => {
      const points = readings.map((reading) => score(airport, reading, bare, shorter, isCodeAllowed))
        .filter((value) => value !== undefined);
      return points.length > 0 ? Math.min(...points) : undefined;
    });
  };
  const best = (found: { airport: Airport }[]) => found.slice(0, limit).map(({ airport }) => airport);
  const withArticle = find(query);
  // La Paz has its article in the name; in "La Provence", "la" would only be the start of La Mole.
  const isName = withArticle.some(({ points }) => points < WORDS_POINTS);
  const withoutArticle = !isName && bare !== query && bare.length > 1 ? find(bare) : [];
  // "The Bahamas", "Insel Sylt"; a part of a name does not count, it could be a typo of another.
  const isRegion = withArticle.some(({ points }) => points === REGION_LIKE_CITY_POINTS);
  const named = isName || isRegion ? [] : shorter
    .map((name) => rate(({ search }) => {
      return search.cities.includes(name) || search.countries.includes(name) ? 1 : undefined;
    }))
    .find((found) => found.length > 0) ?? [];
  // In "The Netherlands", both words are also in the names of Rotterdam, which serves The Hague.
  const matches = best([named, withoutArticle, withArticle].find((found) => found.length > 0) ?? []);
  if (matches.length > 0) {
    // The airport with the code EUA is the last one, after those of the country.
    const coded = isCountry && airports.find((airport) => airport.search.code === query);
    return coded && !matches.includes(coded) ? [...matches.slice(0, limit - 1), coded] : matches;
  }
  const withTypo = rate((airport) => typoScore(airport, query, words));
  if (withTypo.length > 0) {
    return best(withTypo);
  }
  // Unfinished, or with its country: "The Azor", "Ilha da Madeira, Portugal".
  return best(shorter.map((name) => find(name, false)).find((found) => found.length > 0) ?? []);
}

/** "Kos International Airport" and "Kos Island" are both the place "kos". */
function placeOf(name: string): string {
  return normalize(name
    .replace(/\s+(?:(?:international|domestic|regional|municipal)\s+)?airport\b.*$/i, '')
    .replace(/\s+island\s*$/i, ''));
}

/**
 * The airport a text stands for without a doubt: its label, its code, or its city when no other
 * airport matches. A typo or a part of a name never counts, it could mean another place.
 */
export function resolveAirport(airports: Airport[], text: string): Airport | undefined {
  // A label, also from a page in another language: "Vídeň (VIE)".
  const labeled = airports.find(({ code }) => text.trimEnd().endsWith(`(${code})`));
  if (labeled) {
    return labeled;
  }
  const query = normalize(text);
  const canBeCode = text.trim().toLowerCase() === query;
  // "KIS" in capitals is the code, not the city "Kiš"; "KOS" can still be the island "Kos".
  const isCode = airports.some(({ code }) => code === text.trim());
  const isSame = (name: string) => !isCode || name.toLowerCase().includes(query);
  const exact = airports.filter(({ search, placeNames }) => {
    return (canBeCode && search.code === query)
      || (search.cities.includes(query)
        && placeNames.some((name) => normalize(name) === query && isSame(name)));
  });
  const airport = exact[0];
  // Several: "Hue" is a city in Vietnam and the code of an airport in Ethiopia.
  if (!airport || exact.length > 1) {
    return undefined;
  }
  if (airport.search.cities.includes(query)) {
    // Ontario is also a city in California; the city of Oaxaca is in the region.
    if (!airport.search.regions.has(query)
      && airports.some(({ search }) => search.regions.has(query))) {
      return undefined;
    }
    // A part of the name of a region does not count: Jersey, not New Jersey.
    const places = airports.map((other) => {
      const { search } = other;
      return { ...other, search: { ...search, regions: new Map(), allWithRegions: search.all } };
    });
    return searchAirports(places, text, 2).length === 1 ? airport : undefined;
  }
  // "EUA" is the United States in Spanish and the code of an airport in Tonga.
  if (airports.some(({ search }) => {
    return (isCode ? search.countryNames : search.countries).includes(query);
  })) {
    return undefined;
  }
  // "Kos" is a Greek island and the code of an airport in Cambodia.
  const isOtherPlace = airports.some((other) => {
    return other !== airport && other.search.all.includes(` ${query} `)
      // Some airports list a code in capitals among their names.
      && other.placeNames.some((name) => {
        return name.trim() !== airport.code && placeOf(name) === query && isSame(name);
      });
  });
  return isOtherPlace ? undefined : airport;
}
