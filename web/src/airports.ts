import { fetchJson } from './fetchJson';
import { DEFAULT_LOCALE } from './i18n/locales';
import { DATA_VERSION } from './versions';

/** Columns of airports.json: code, name, city, country, rank (0 = large), other names. */
export type AirportRow = [string, string, string, string, number, string];

/** City names in another language by airport code, only where they differ from the English ones. */
export type CityNames = Record<string, string>;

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
    all: string;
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

// By language, a city that goes before a country of the same name: Granada in Spain and Grenada.
const CITY_BEFORE_COUNTRY: Record<string, string> = { es: 'GRX', fr: 'GRX', 'pt-br': 'GRX' };

function labelOf(code: string, name: string, city: string): string {
  return `${city || name} (${code})`;
}

export function toAirports(
  rows: AirportRow[], locale: string, cityNames: CityNames = {},
): Airport[] {
  const regions = new Intl.DisplayNames(locale, { type: 'region' });
  const english = new Intl.DisplayNames('en', { type: 'region' });
  const countries = new Map<string, { names: string[]; search: string[] }>();
  rows.forEach(([, , , code]) => {
    if (!countries.has(code)) {
      const name = regions.of(code) ?? code;
      // The airport names are in English, so people may type the country in English too.
      const aliases = [DEFAULT_LOCALE, locale].flatMap((id) => COUNTRY_ALIASES[id]?.[code] ?? []);
      const names = [name, english.of(code) ?? code, ...aliases];
      countries.set(code, { names, search: [...new Set(names.flatMap(spellings).map(normalize))] });
    }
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
    const search = {
      code: normalize(code),
      others: normalize([...spellings(others), ...localOthers].join(' ')),
    };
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
        all: ` ${[search.code, title, search.others, ...country.search].filter(Boolean).join(' ')}`,
      },
    };
  });
}

interface Loaded {
  rows: AirportRow[];
  cityNames: CityNames;
}

let files: Promise<Loaded> | undefined;
let airports: Promise<Airport[]> | undefined;

/** Loads the files once; a failed load is tried again on the next call. */
function loadFiles(locale: string): Promise<Loaded> {
  const folder = `/data/${DATA_VERSION}`;
  files ??= Promise.all([
    fetchJson<AirportRow[]>(`${folder}/airports.json`),
    locale === DEFAULT_LOCALE ? {} : fetchJson<CityNames>(`${folder}/cities/${locale}.json`),
  ]).then(([rows, cityNames]) => ({ rows, cityNames })).catch((error: unknown) => {
    files = undefined;
    throw error;
  });
  return files;
}

/** The airports with everything the search needs. */
export function loadAirports(locale: string): Promise<Airport[]> {
  airports ??= loadFiles(locale)
    .then(({ rows, cityNames }) => toAirports(rows, locale, cityNames))
    .catch((error: unknown) => {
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

/** How well an airport fits, 0 is best; undefined when it does not match. */
function score(
  { search }: Airport, query: string, country: string, canBeCode: boolean,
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
  if (search.cities.some((city) => city.startsWith(query))) {
    return 2;
  }
  if (search.title.includes(` ${query}`)) {
    return 3;
  }
  if (search.others.includes(` ${query}`)) {
    return 4;
  }
  return query.split(' ').every((word, i) => {
    // The "da" of "Estados Unidos da América" is not the start of Da Lat.
    const text = i === 0 && /^d[aeo]$/.test(word) ? `${search.title}${search.others}` : search.all;
    return text.includes(` ${word}`);
  }) ? 5 : undefined;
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
  let total = 0;
  let allowedTotal = 0;
  for (const word of words) {
    const allowed = allowedTypos(word);
    const best = Math.min(...candidates.map((candidate) => typosToStart(word, candidate, allowed)));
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
  return isCityStart ? total : total + 1;
}

/** The best matches for what someone typed; typos count only when nothing else matches. */
export function searchAirports(airports: Airport[], text: string, limit = 8): Airport[] {
  const query = normalize(text);
  if (query.length < 2) {
    return [];
  }
  const words = query.split(' ');
  const bare = normalize(text.replace(ARTICLE, ''));
  // "Kiš" is a city, not the code KIS; "EUA" is the United States in Portuguese.
  const isCountry = airports.some(({ search }) => search.countryNames.includes(query));
  const canBeCode = text.trim().toLowerCase() === query && !isCountry;
  // Size counts too: a large airport matching in its name goes before a heliport in the right city.
  const order = ({ airport, points }: { airport: Airport; points: number }): number => {
    const isCode = canBeCode && airport.search.code === query;
    return isCode ? -1 : points + airport.rank * 1.5;
  };
  const rate = (rater: (airport: Airport) => number | undefined): Airport[] => {
    return airports
      .map((airport) => ({ airport, points: rater(airport) }))
      .filter((match): match is { airport: Airport; points: number } => match.points !== undefined)
      .sort((a, b) => order(a) - order(b))
      .slice(0, limit)
      .map((match) => match.airport);
  };
  const find = (name: string): Airport[] => {
    // "London St" is the start of Stansted, "Sault Ste" of Sainte.
    const readings = [...new Set([name, name.replace(/(^| )st(?=e?$)/, '$1saint')])];
    return rate((airport) => {
      const points = readings.map((reading) => score(airport, reading, bare, canBeCode))
        .filter((value) => value !== undefined);
      return points.length > 0 ? Math.min(...points) : undefined;
    });
  };
  const matches = find(query);
  if (matches.length > 0) {
    // The airport with the code EUA is the last one, after those of the country.
    const named = isCountry && airports.find((airport) => airport.search.code === query);
    return named && !matches.includes(named) ? [...matches.slice(0, limit - 1), named] : matches;
  }
  // "La Corse"; "La Paz" was found above.
  const withoutArticle = bare !== query && bare.length > 1 ? find(bare) : [];
  return withoutArticle.length > 0
    ? withoutArticle : rate((airport) => typoScore(airport, query, words));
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
    return searchAirports(airports, text, 2).length === 1 ? airport : undefined;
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
