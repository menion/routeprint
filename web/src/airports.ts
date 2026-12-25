import { DATA_VERSION } from './versions';

/** Columns of airports.json: code, name, city, country, rank (0 = large), other names. */
export type AirportRow = [string, string, string, string, number, string];

export interface Airport {
  code: string;
  name: string;
  /** City and code, e.g. "Prague (PRG)"; the airport name where the city is unknown. */
  label: string;
  country: string;
  rank: number;
  search: { code: string; city: string; title: string; others: string; all: string };
}

// Letters that Unicode does not split into a base letter and an accent.
const LETTERS: Record<string, string> = {
  ß: 'ss', æ: 'ae', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ə: 'a',
};

// "D.C.", which is searched as one word.
const ABBREVIATION = /(^|[^\p{L}\p{N}])((?:\p{L}\.)+(?:\p{L}(?![\p{L}\p{N}]))?)/gu;

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[ßæøłđðþıə]/g, (letter) => LETTERS[letter]!)
    .replace(/['’]/g, '')
    .replace(ABBREVIATION, (_, before: string, letters: string) => {
      return `${before}${letters.replaceAll('.', '')} `;
    })
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function toAirports(rows: AirportRow[], locale: string): Airport[] {
  const countries = new Intl.DisplayNames(locale, { type: 'region' });
  return rows.map(([code, name, city, countryCode, rank, others]) => {
    const country = countries.of(countryCode) ?? countryCode;
    return {
      code,
      name,
      label: `${city || name} (${code})`,
      country,
      rank,
      search: {
        code: normalize(code),
        city: normalize(city),
        title: ` ${normalize(`${city} ${name}`)}`,
        others: ` ${normalize(others)}`,
        all: ` ${normalize([code, city, name, others, country].join(' '))}`,
      },
    };
  });
}

let loading: Promise<Airport[]> | undefined;

/** Loads the search data once; a failed load is tried again on the next call. */
export function loadAirports(locale: string): Promise<Airport[]> {
  loading ??= fetch(`/data/${DATA_VERSION}/airports.json`, { signal: AbortSignal.timeout(20_000) })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`airports.json: HTTP ${response.status}`);
      }
      return response.json() as Promise<AirportRow[]>;
    })
    .then((rows) => toAirports(rows, locale))
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

/** How well an airport fits, 0 is best; undefined when it does not match. */
function score({ search }: Airport, query: string, words: string[]): number | undefined {
  if (search.code === query) {
    return 0;
  }
  if (search.city === query) {
    return 1;
  }
  if (search.city.startsWith(query)) {
    return 2;
  }
  if (search.title.includes(` ${query}`)) {
    return 3;
  }
  if (search.others.includes(` ${query}`)) {
    return 4;
  }
  return words.every((word) => search.all.includes(` ${word}`)) ? 5 : undefined;
}

/** Edit distance that counts swapping two neighboring letters as one typo. */
function typos(a: string, b: string): number {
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
  return previous[b.length]!;
}

function allowedTypos(word: string): number {
  return word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
}

/** Fewest typos that turn a possibly unfinished word into the candidate; Infinity above allowed. */
function typosToStart(word: string, candidate: string, allowed: number): number {
  // Comparing lengths first skips most of the slow comparisons.
  if (candidate.length < word.length - allowed) {
    return Infinity;
  }
  const start = typos(word, candidate.slice(0, word.length));
  const isWhole = candidate.length > word.length && candidate.length <= word.length + allowed;
  const best = isWhole ? Math.min(start, typos(word, candidate)) : start;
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
  const isCityStart = typosToStart(query, search.city, allowedTotal) !== Infinity;
  return isCityStart ? total : total + 1;
}

/** The best matches for what someone typed; typos count only when nothing else matches. */
export function searchAirports(airports: Airport[], text: string, limit = 8): Airport[] {
  const query = normalize(text);
  if (query.length < 2) {
    return [];
  }
  const words = query.split(' ');
  // Size counts too: a large airport matching in its name goes before a heliport in the right city.
  const order = ({ airport, points }: { airport: Airport; points: number }): number => {
    const isCode = airport.search.code === query;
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
  const matches = rate((airport) => score(airport, query, words));
  return matches.length > 0 ? matches : rate((airport) => typoScore(airport, query, words));
}

/**
 * The airport a text stands for without a doubt: its label, its code, or its city when no other
 * airport matches. A typo or a part of a name never counts, it could mean another place.
 */
export function resolveAirport(airports: Airport[], text: string): Airport | undefined {
  const query = normalize(text);
  const exact = airports.filter(({ label, search }) => {
    return label === text || search.code === query || search.city === query;
  });
  const airport = exact[0];
  // Several: "Hue" is a city in Vietnam and the code of an airport in Ethiopia.
  if (!airport || exact.length > 1) {
    return undefined;
  }
  const isOnlyMatch = airport.search.city !== query || searchAirports(airports, text, 2).length === 1;
  return isOnlyMatch ? airport : undefined;
}
