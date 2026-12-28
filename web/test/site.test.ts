import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { resolveAirport, searchAirports, toAirports } from '../src/airports';
import type { AirportRow, CityNames, RegionRow } from '../src/airports';
import { DEFAULT_LOCALE, LOCALES } from '../src/i18n/locales';
import { AIRCRAFT_NAMES, tripUrl } from '../src/trip';
import { DATA_VERSION, METHODOLOGY_VERSION } from '../src/versions';

function data<T>(file: string): T {
  return JSON.parse(
    readFileSync(new URL(`../public/data/${DATA_VERSION}/${file}`, import.meta.url), 'utf8'),
  ) as T;
}

describe('airport data', () => {
  const coords = data<Record<string, [number, number]>>('coords.json');
  const airports = data<AirportRow[]>('airports.json');

  it('has the same airports in both files, with a code, name and country', () => {
    expect(airports.map(([code]) => code)).toEqual(Object.keys(coords));
    airports.forEach(([code, name, , country]) => {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(name).not.toBe('');
      expect(country).toMatch(/^[A-Z]{2}$/);
    });
  });

  it('has coordinates in range, Prague where it belongs', () => {
    Object.values(coords).forEach(([lat, lon]) => {
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lon)).toBeLessThanOrEqual(180);
    });
    expect(coords['PRG']![0]).toBeCloseTo(50.1, 1);
    expect(coords['PRG']![1]).toBeCloseTo(14.26, 1);
  });
});

describe.each([
  ['cs', ['Praha', 'Vídeň', 'Mnichov', 'Londýn', 'Moskva']],
  ['de', ['Prag', 'Wien', 'München', 'London', 'Moskau']],
  ['es', ['Praga', 'Viena', 'Múnich', 'Londres', 'Moscú']],
  ['fr', ['Prague', 'Vienne', 'Munich', 'Londres', 'Moscou']],
  ['pt-br', ['Praga', 'Viena', 'Munique', 'Londres', 'Moscou']],
])('city names in %s', (locale, usual) => {
  const english = new Map(data<AirportRow[]>('airports.json').map(([code, , city]) => [code, city]));
  const names = data<CityNames>(`cities/${locale}.json`);

  it('are for airports we have, and differ from the English ones', () => {
    Object.entries(names).forEach(([code, name]) => {
      expect(english.get(code), code).toMatch(/\S/);
      expect(name, code).toMatch(/^[^(),]*\p{L}[^(),]*$/u);
      expect(name, code).not.toBe(english.get(code));
    });
  });

  it('are the usual ones', () => {
    const codes = ['PRG', 'VIE', 'MUC', 'LHR', 'SVO'];
    expect(codes.map((code) => names[code] ?? english.get(code))).toEqual(usual);
  });
});

it('has city names for every language of the site', () => {
  Object.keys(LOCALES).filter((locale) => locale !== DEFAULT_LOCALE).forEach((locale) => {
    expect(() => data(`cities/${locale}.json`)).not.toThrow();
  });
});

it.each(Object.keys(LOCALES))('has the same regions with airports we have in %s', (locale) => {
  const known = new Set(data<AirportRow[]>('airports.json').map(([code]) => code));
  const regions = data<RegionRow[]>(`regions/${locale}.json`);
  const codesAndEnglish = (rows: RegionRow[]) => rows.map((row) => [row[0], row.at(-1)]);
  expect(codesAndEnglish(regions)).toEqual(codesAndEnglish(data<RegionRow[]>('regions/en.json')));
  regions.forEach(([codes, ...names]) => {
    expect(codes.split(' ').filter((code) => !known.has(code)), names[0]).toEqual([]);
    names.forEach((name) => expect(name).toMatch(/^[^(),]*\p{L}[^(),]*$/u));
  });
});

describe('airport search', () => {
  const airports = toAirports(
    data<AirportRow[]>('airports.json'), 'en', {}, data<RegionRow[]>('regions/en.json'),
  );
  const codes = (text: string) => searchAirports(airports, text).map((airport) => airport.code);

  it.each([
    ['a city', 'Prague', 'PRG'],
    ['the start of a city', 'reykj', 'KEF'],
    ['a code', 'jfk', 'JFK'],
    ['the code of a small airport', 'BRA', 'BRA'],
    ['the suburb of an airport', 'Zaventem', 'BRU'],
    ['the best known of two cities', 'Newcastle', 'NCL'],
    ['the name of a city in its own language', 'Köln', 'CGN'],
    ['the name of an island in its own language', 'Kerkyra', 'CFU'],
    ['a city that has only its suburb in the source', 'Taipei', 'TPE'],
    ['an abbreviation with dots', 'Washington, D.C.', 'DCA'],
    ['an airport name', 'heathrow', 'LHR'],
    ['a saint in full', 'Saint Louis', 'STL'],
    ['a city written as one word', 'Hongkong', 'HKG'],
    ['a saint at the end of an unfinished name', 'Sault Ste', 'CIU'],
    ['an unfinished word that looks like a saint', 'London St', 'STN'],
    ['a street', 'East 34th St', 'TSS'],
    ['the start of a word like the short saint', 'sto', 'ARN'],
    ['another name of the city', 'Praha', 'PRG'],
    ['a name without its accents', 'malaga', 'AGP'],
    ['a letter that is not an accent', 'Tromso', 'TOS'],
    ['a city and its country', 'london canada', 'YXU'],
    ['a city and a short country name', 'London UK', 'LGW'],
    ['a typo', 'barcelna', 'BCN'],
    ['a missing letter in an unfinished word', 'stokho', 'ARN'],
    ['an extra letter in an unfinished word', 'stocckh', 'ARN'],
    ['swapped letters', 'Pargue', 'PRG'],
    ['two typos in a long word', 'amstredamm', 'AMS'],
    ['a typo in a city of two words', 'san fransisco', 'SFO'],
    ['a typo in a city that is part of another', 'mimai', 'MIA'],
  ])('finds %s: %s', (_, text, code) => {
    expect(codes(text)[0]).toBe(code);
  });

  describe('on Czech pages', () => {
    const czech = toAirports(
      data<AirportRow[]>('airports.json'), 'cs', data<CityNames>('cities/cs.json'),
      data<RegionRow[]>('regions/cs.json'),
    );

    it.each([
      ['a city and its country in Czech', 'praha česko', 'PRG'],
      ['the suburb of an airport in Czech', 'Tchao-jüan', 'TPE'],
      ['a city and its country in English', 'prague czechia', 'PRG'],
      ['a Czech name', 'Vídeň', 'VIE'],
      ['a Czech name without its accents', 'mnichov', 'MUC'],
      ['the start of a Czech name', 'benát', 'VCE'],
      ['a typo in a Czech name', 'Drážďnay', 'DRS'],
      ['a typo in a longer Czech name', 'Barcelnoa', 'BCN'],
      ['an English name', 'Vienna', 'VIE'],
    ])('finds %s: %s', (_, text, code) => {
      expect(searchAirports(czech, text)[0]?.code).toBe(code);
    });

    it('puts the airports of Vancouver before those of the island', () => {
      const found = searchAirports(czech, 'Vancouver').map(({ code }) => code);
      expect(found.slice(0, 2)).toEqual(['YVR', 'CXH']);
    });

    it('labels and resolves a city by its Czech name, and resolves the English one', () => {
      expect(resolveAirport(czech, 'Praha')?.label).toBe('Praha (PRG)');
      expect(resolveAirport(czech, 'Prague')?.code).toBe('PRG');
      expect(resolveAirport(czech, 'Prague (PRG)')?.code).toBe('PRG');
      expect(resolveAirport(czech, 'Londýn')).toBeUndefined();
    });

    it.each([
      ['Kréta', 'HER'],
      ['Kréta', 'CHQ'],
      ['Tokio', 'NRT'],
      ['Varšava', 'WMI'],
      ['Bukurešť', 'OTP'],
      ['Londýn', 'LTN'],
      ['Brusel', 'CRL'],
    ])('offers the other airports of a city by its Czech name too: %s', (text, code) => {
      expect(resolveAirport(czech, text)).toBeUndefined();
      expect(searchAirports(czech, text).map((airport) => airport.code)).toContain(code);
    });

    it.each([
      ['one city of several', 'Terst', 'TRS'],
      ['a city whose airport is in a suburb', 'Athény', 'ATH'],
      ['an island by its Czech label from before', 'Babeldaob', 'ROR'],
      ['its other spelling', 'Atény', 'ATH'],
      ['a city that is a code without its accent', 'Kiš', 'KIH'],
    ])('finds %s: %s', (_, text, code) => {
      expect(searchAirports(czech, text)[0]?.code).toBe(code);
    });

    it('offers an airport by the Czech name of its suburb after a city that starts so', () => {
      expect(searchAirports(czech, 'Síb').map((airport) => airport.code)).toContain('MCT');
    });

    it('takes three capitals for a code, unless a place has the same name', () => {
      expect(resolveAirport(czech, 'KIS')?.code).toBe('KIS');
      expect(resolveAirport(czech, 'KOS')).toBeUndefined();
    });
  });

  describe('on German pages', () => {
    const german = toAirports(
      data<AirportRow[]>('airports.json'), 'de', data<CityNames>('cities/de.json'),
      data<RegionRow[]>('regions/de.json'),
    );

    it.each([
      ['a German name', 'Genf', 'GVA'],
      ['a German name that we added', 'Ulan-Bator', 'UBN'],
      ['an umlaut written with e', 'Muenchen', 'MUC'],
      ['the start of a name with an umlaut written with e', 'Zuer', 'ZRH'],
      ['ss for ß', 'Strassburg', 'SXB'],
      ['a longer name of a city', 'Tel Aviv-Jaffa', 'TLV'],
      ['the Basque name of a city', 'Donostia', 'EAS'],
      ['an English name', 'Cologne', 'CGN'],
      ['a country', 'Österreich', 'GRZ'],
      ['a short country name', 'VAE', 'AAN'],
      ['a country with an umlaut written with e', 'Oesterreich', 'GRZ'],
    ])('finds %s: %s', (_, text, code) => {
      expect(searchAirports(german, text)[0]?.code).toBe(code);
    });

    it('takes both spellings of an umlaut for the same city', () => {
      const codesOf = (text: string) => searchAirports(german, text).map(({ code }) => code);
      expect(codesOf('Muenchen')).toEqual(codesOf('München'));
      expect(codesOf('Duesseldorf')).toEqual(['DUS', 'NRN']);
      expect(codesOf('Malmoe')).toEqual(codesOf('Malmö'));
      expect(resolveAirport(german, 'Duesseldorf')).toBeUndefined();
      expect(resolveAirport(german, 'Malmoe')).toBeUndefined();
      expect(resolveAirport(german, 'Zuerich')).toBe(resolveAirport(german, 'Zürich'));
      expect(resolveAirport(german, 'Nuernberg')?.code).toBe('NUE');
    });
  });

  describe('on Spanish pages', () => {
    const spanish = toAirports(
      data<AirportRow[]>('airports.json'), 'es', data<CityNames>('cities/es.json'),
      data<RegionRow[]>('regions/es.json'),
    );

    it.each([
      ['a Spanish name', 'Ginebra', 'GVA'],
      ['a Spanish name without its accents', 'pekin', 'PEK'],
      ['a letter with a tilde', 'La Coruna', 'LCG'],
      ['the usual name of a Mexican city', 'Querétaro', 'QRO'],
      ['a Spanish name of a city that keeps its own', 'San Pablo', 'CGH'],
      ['a former name of a city', 'Puerto Elizabeth', 'PLZ'],
      ['an island', 'Creta', 'CHQ'],
      ['the Argentine side of the falls', 'Iguazú', 'IGR'],
      ['their Brazilian side', 'Foz de Iguazú', 'IGU'],
      ['a longer name of a city', 'Salvador de Bahía', 'SSA'],
      ['the city of an island', 'Las Palmas de Gran Canaria', 'LPA'],
      ['an abbreviation of a city', 'CDMX', 'MEX'],
      ['the full name of a city', 'Oaxaca de Juárez', 'OAX'],
      ['a city before the country of the same name', 'Granada', 'GRX'],
      ['an island that is not in the name of its airport', 'Tahití', 'PPT'],
      ['a city with the long name of its country', 'Miami, Estados Unidos de América', 'MIA'],
      ['an English name', 'Seville', 'SVQ'],
    ])('finds %s: %s', (_, text, code) => {
      expect(searchAirports(spanish, text)[0]?.code).toBe(code);
    });

    it('asks whether "Cos" is the island or the code of Colorado Springs', () => {
      expect(resolveAirport(spanish, 'Cos')).toBeUndefined();
      expect(searchAirports(spanish, 'Cos').map(({ code }) => code)).toEqual(expect.arrayContaining(['COS', 'KGS']));
    });

    it('does not take a country for the code of an airport', () => {
      expect(resolveAirport(spanish, 'EUA')).toBeUndefined();
      expect(resolveAirport(spanish, 'EAU')).toBeUndefined();
    });

    it('finds the airports of a group of islands', () => {
      const found = searchAirports(spanish, 'Islas Canarias').map(({ code }) => code);
      expect(found.sort()).toEqual(['ACE', 'FUE', 'GMZ', 'LPA', 'SPC', 'TFN', 'TFS', 'VDE']);
    });

    it('asks whether "Antioquia" is the region of Medellín or the Turkish city', () => {
      expect(resolveAirport(spanish, 'Antioquia')).toBeUndefined();
      expect(searchAirports(spanish, 'Antioquia').map(({ code }) => code)).toEqual(['HTY', 'MDE', 'EOH']);
    });
  });

  describe('on French pages', () => {
    const french = toAirports(
      data<AirportRow[]>('airports.json'), 'fr', data<CityNames>('cities/fr.json'),
      data<RegionRow[]>('regions/fr.json'),
    );

    it.each([
      ['a French name', 'Genève', 'GVA'],
      ['a French name without its accents', 'pekin', 'PEK'],
      ['the usual name of a city', 'Bruxelles', 'BRU'],
      ['a name with an apostrophe', "Port-d’Espagne", 'POS'],
      ['a city before the country of the same name', 'Grenade', 'GRX'],
      ['another name of a city', 'Salonique', 'SKG'],
      ['a country with its article', 'La Guadeloupe', 'PTP'],
      ['a country with its article and usual name', 'La Guyane', 'CAY'],
      ['a city that starts with an article', 'La Rochelle', 'LRH'],
      ['a country with an elided article', 'L’Inde', 'AMD'],
      ['a region with its article', 'La Corse', 'BIA'],
      ['islands with their article', 'Les Canaries', 'ACE'],
      ['an unfinished country with its article', 'Le Portug', 'FAO'],
      ['an abbreviated saint', 'St-Denis', 'RUN'],
      ['its feminine', 'Ste Lucie', 'UVF'],
      ['the other spelling of a city', 'AlUla', 'ULH'],
      ['a traditional name of a city', 'Tananarive', 'TNR'],
      ['the short name of a city', 'Francfort', 'FRA'],
      ['its long name', 'Francfort-sur-le-Main', 'FRA'],
      ['an English name', 'Venice', 'VCE'],
    ])('finds %s: %s', (_, text, code) => {
      expect(searchAirports(french, text)[0]?.code).toBe(code);
    });

    it('finds all large airports of Corsica', () => {
      const found = searchAirports(french, 'Corse').map(({ code }) => code);
      expect(found.sort()).toEqual(['AJA', 'BIA', 'CLY', 'FSC']);
    });
  });

  describe('on Portuguese pages', () => {
    const portuguese = toAirports(
      data<AirportRow[]>('airports.json'), 'pt-br', data<CityNames>('cities/pt-br.json'),
      data<RegionRow[]>('regions/pt-br.json'),
    );

    it.each([
      ['a Brazilian name', 'Nova York', 'JFK'],
      ['the European one', 'Nova Iorque', 'JFK'],
      ['a name without its accents', 'amsterda', 'AMS'],
      ['a city before the country of the same name', 'Granada', 'GRX'],
      ['a city that keeps its English name', 'Eskisehir', 'AOE'],
      ['islands', 'Ilhas Canárias', 'ACE'],
      ['the usual name of an airport', 'Confins', 'CNF'],
      ['a city with its country', 'Santiago do Chile', 'SCL'],
      ['a traditional name of a city', 'Breslávia', 'WRO'],
      ['a code that is a country without its accent', 'OMA', 'OMA'],
      ['an unfinished country with "do"', 'Coreia do Su', 'CJJ'],
      ['a city with such a country', 'Seul, Coreia do Sul', 'GMP'],
      ['a Portuguese name that the page does not show', 'Avinhão', 'AVN'],
      ['an English name', 'Cologne', 'CGN'],
    ])('finds %s: %s', (_, text, code) => {
      expect(searchAirports(portuguese, text)[0]?.code).toBe(code);
    });

    it('takes a code for a code, and a country for a country', () => {
      expect(resolveAirport(portuguese, 'OMA')?.code).toBe('OMA');
      expect(resolveAirport(portuguese, 'oma')).toBeUndefined();
      expect(resolveAirport(portuguese, 'EUA')).toBeUndefined();
      expect(resolveAirport(portuguese, 'Da Lat')?.code).toBe('DLI');
    });

    it('lists the airport with the code of a country last', () => {
      const rows = data<AirportRow[]>('airports.json');
      const countryOf = new Map(rows.map(([code, , , of]) => [code, of]));
      const found = searchAirports(portuguese, 'EUA').map(({ code }) => code);
      expect(found).toHaveLength(8);
      expect(found.at(-1)).toBe('EUA');
      expect(new Set(found.slice(0, -1).map((code) => countryOf.get(code)))).toEqual(new Set(['US']));
    });

    it.each([
      ['Sidney', 'SYD'],
      ['São Martinho', 'SXM'],
    ])('offers the best known place of a name that a smaller one has too: %s', (text, code) => {
      expect(resolveAirport(portuguese, text)).toBeUndefined();
      expect(searchAirports(portuguese, text).map((airport) => airport.code)).toContain(code);
    });
  });

  it.each([
    ['en', 'Great Britain', 'GB'],
    ['en', 'Ivory Coast', 'CI'],
    ['en', 'Czech Republic', 'CZ'],
    ['cs', 'Velká Británie', 'GB'],
    ['cs', 'Holandsko', 'NL'],
    ['de', 'Großbritannien', 'GB'],
    ['de', 'Weißrussland', 'BY'],
    ['de', 'Kap Verde', 'CV'],
    ['de', 'Birma', 'MM'],
    ['de', 'Mazedonien', 'MK'],
    ['de', 'DR Kongo', 'CD'],
    ['es', 'Costa de Marfil', 'CI'],
    ['es', 'República Checa', 'CZ'],
    ['es', 'Arabia Saudita', 'SA'],
    ['es', 'EE. UU.', 'US'],
    ['es', 'Islas Maldivas', 'MV'],
    ['fr', 'Île Maurice', 'MU'],
    ['pt-br', 'República Tcheca', 'CZ'],
    ['pt-br', 'Holanda', 'NL'],
    ['pt-br', 'Benim', 'BJ'],
    ['pt-br', 'Turquemenistão', 'TM'],
    ['fr', 'République tchèque', 'CZ'],
    ['fr', 'Centrafrique', 'CF'],
    ['cs', 'Slovenská republika', 'SK'],
  ])('finds a country by its usual name on pages in %s: %s', (locale, text, country) => {
    const rows = data<AirportRow[]>('airports.json');
    const countryOf = new Map(rows.map(([code, , , of]) => [code, of]));
    const found = searchAirports(toAirports(rows, locale), text);
    expect(new Set(found.map(({ code }) => countryOf.get(code)))).toEqual(new Set([country]));
  });

  it.each([
    ['en', 'Sicily', ['CTA', 'PMO']],
    ['en', 'England', ['LGW', 'LHR']],
    ['en', 'Hawaii', ['HNL', 'OGG']],
    ['en', 'Java', ['CGK', 'SUB']],
    ['en', 'Wales', ['CWL']],
    ['en', 'Majorca', ['PMI']],
    ['en', 'The Azores', ['PDL', 'TER']],
    ['en', 'Shetland Islands', ['LSI', 'LWK']],
    ['en', 'North Island', ['AKL', 'WLG']],
    ['en', 'Palawan', ['PPS', 'USU']],
    ['en', 'Gauteng', ['JNB']],
    ['en', 'Honshu', ['HND', 'KIX']],
    ['en', 'Vancouver Island', ['YYJ', 'YCD']],
    ['en', 'The Canary Islands', ['LPA', 'GMZ']],
    ['en', 'The North Island', ['AKL', 'WLG']],
    ['en', 'The Big Island', ['KOA', 'ITO']],
    ['en', 'The Azor', ['PDL', 'TER']],
    ['en', 'Shanxi', ['TYN', 'YCU', 'LLV']],
    ['de', 'Insel Vancouver', ['YYJ', 'YCD']],
    ['pt-br', 'Ilha da Madeira, Portugal', ['FNC', 'PXO']],
    ['cs', 'Sicílie', ['CTA', 'PMO']],
    ['cs', 'Toskánsko', ['FLR', 'PSA']],
    ['de', 'Sizilien', ['CTA', 'PMO']],
    ['de', 'Azoren', ['PDL', 'TER']],
    ['de', 'Kanaren', ['TFS', 'SPC']],
    ['de', 'Insel Kreta', ['HER', 'CHQ']],
    ['es', 'Hawái', ['HNL', 'OGG']],
    ['es', 'Isla de Sicilia', ['CTA', 'PMO']],
    ['es', 'Australia del Sur', ['ADL']],
    ['fr', 'La Sicile', ['CTA', 'PMO']],
    ['fr', "L'Angleterre", ['LGW', 'LHR']],
    ['fr', 'La Sicil', ['CTA', 'PMO']],
    ['fr', 'La Provence', ['MRS', 'NCE']],
    ['fr', 'Les Baléares', ['PMI', 'IBZ', 'MAH']],
    ['pt-br', 'Açores', ['PDL', 'TER']],
    ['pt-br', 'Ilha da Madeira', ['FNC', 'PXO']],
    ['pt-br', 'Ilha de Bali', ['DPS']],
    ['pt-br', 'Inglaterra', ['LGW', 'LHR']],
  ])('finds the airports of a region or island on pages in %s: %s', (locale, text, expected) => {
    const regions = data<RegionRow[]>(`regions/${locale}.json`);
    const inside = regions.find(([codes]) => expected.every((code) => codes.includes(code)))![0];
    const cities = locale === 'en' ? {} : data<CityNames>(`cities/${locale}.json`);
    const rows = data<AirportRow[]>('airports.json');
    const found = searchAirports(toAirports(rows, locale, cities, regions), text)
      .map(({ code }) => code);
    expect(found).toEqual(expect.arrayContaining(expected));
    expect(inside).toContain(found[0]);
  });

  it('finds a city with its region, and an unfinished region', () => {
    expect(codes('Buffalo, New York')[0]).toBe('BUF');
    expect(codes('Portland Maine')).toEqual(['PWM']);
    expect(codes('Tusca')).toEqual(expect.arrayContaining(['FLR', 'PSA']));
  });

  it('finds regions of the same name in two countries', () => {
    expect(codes('Punjab')).toEqual(expect.arrayContaining(['ATQ', 'LHE']));
  });

  it('puts the airports of a city before the region of the same name', () => {
    expect(codes('New York').slice(0, 3)).toEqual(['JFK', 'LGA', 'EWR']);
    expect(codes('New York')).toEqual(expect.arrayContaining(['SWF', 'HPN']));
    expect(codes('New York, USA')[0]).toBe('EWR');
    expect(codes('Valencia, Spain')[0]).toBe('VLC');
    expect(codes('Jammu, India')[0]).toBe('IXJ');
    expect(codes('Vancouver, Canada')).toContain('CXH');
    expect(codes('Jersy')[0]).toBe('JER');
    expect(codes('Quebec')[0]).toBe('YQB');
    expect(codes('Quebec')).toContain('YUL');
  });

  it('resolves a city in the region of the same name, not one that is elsewhere', () => {
    expect(resolveAirport(airports, 'Oaxaca')?.code).toBe('OAX');
    expect(resolveAirport(airports, 'Jersey')?.code).toBe('JER');
    expect(resolveAirport(airports, 'Ontario')).toBeUndefined();
    expect(resolveAirport(airports, 'Sicily')).toBeUndefined();
  });

  it('finds a place with its article or kind, and still a typo', () => {
    expect(codes('The Bahamas')).toContain('NAS');
    expect(codes('El Dordo')).toContain('BOG');
    expect(codes('the netherlands')[0]).toBe('AMS');
    expect(codes('La Florida')).toEqual(expect.arrayContaining(['LSC', 'MCO']));
  });

  it('offers saints for "St."', () => {
    expect(codes('St.')).toContain('STL');
  });

  it('finds both countries called Congo, not a name that starts so', () => {
    const rows = data<AirportRow[]>('airports.json');
    const countryOf = new Map(rows.map(([code, , , of]) => [code, of]));
    expect(new Set(codes('Congo').map((code) => countryOf.get(code)))).toEqual(new Set(['CD', 'CG']));
  });

  it('does not search the country names of other languages', () => {
    // "EE. UU." is the United States in Spanish.
    expect(codes('Lake E')).toEqual(['LEL']);
  });

  it('gives the airports of a country for its whole name, a city of that name first', () => {
    const rows = data<AirportRow[]>('airports.json');
    const countryOf = new Map(rows.map(([code, , , country]) => [code, country]));
    const found = searchAirports(toAirports(rows, 'cs'), 'Island');
    expect(found.map(({ code }) => countryOf.get(code))).toEqual(Array(8).fill('IS'));
    expect(codes('Niger').map((code) => countryOf.get(code))[0]).toBe('NE');
    expect(codes('Mexico')[0]).toBe('MEX');
    expect(searchAirports(toAirports(rows, 'cs'), 'Mexiko')[0]?.code).toBe('MEX');
    expect(codes('Kenya')[0]).toBe('NBO');
    expect(codes('Salvador')[0]).toBe('SSA');
  });

  it('puts the large airports of a city first, then others with its name', () => {
    expect(codes('London').slice(0, 2).sort()).toEqual(['LGW', 'LHR']);
    expect(codes('New York').slice(0, 3)).toEqual(['JFK', 'LGA', 'EWR']);
  });

  it('gives nothing for one letter or nonsense', () => {
    expect(codes('p')).toEqual([]);
    expect(codes('  ')).toEqual([]);
    expect(codes('qqqqzzzz')).toEqual([]);
  });

  it('labels an airport without a city by its name', () => {
    airports.forEach((airport) => expect(airport.label).toMatch(/^\S.* \([A-Z]{3}\)$/));
  });

  it('resolves a label, a code or the only match, but does not choose between several', () => {
    const resolved = (text: string) => resolveAirport(airports, text)?.code;
    expect(resolved('Prague (PRG)')).toBe('PRG');
    expect(resolved('Vídeň (VIE)')).toBe('VIE');
    expect(resolved(' lhr ')).toBe('LHR');
    expect(resolved('LAS')).toBe('LAS');
    expect(resolved('sea')).toBe('SEA');
    expect(resolved('prague')).toBe('PRG');
    expect(resolved('Athens')).toBe('ATH');
    expect(resolved('Cologne')).toBe('CGN');
    expect(resolved('London')).toBeUndefined();
    expect(resolved('')).toBeUndefined();
  });

  it.each([
    ['the start of another name', 'Essen'],
    ['a typo away from another name', 'Odessa'],
    ['a word of another name', 'Oxford'],
    ['a city and the code of another airport', 'Hue'],
    ['an island and the code of another airport', 'Kos'],
    ['another name and the code of another airport', 'Goa'],
    ['a city with a second airport outside it', 'Tokyo'],
  ])('does not resolve %s: %s', (_, text) => {
    expect(resolveAirport(airports, text)).toBeUndefined();
  });
});

describe('sources page', () => {
  it('says for every source in the bibliography what it is used for and its license', () => {
    const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
    const listed = (JSON.parse(read('sources/bibliography.json')) as { id: string }[]).map(({ id }) => id);
    const { groups } = parse(read('content/en/sources.yaml')) as {
      groups: { sources: Record<string, { use: string; license: string }> }[];
    };
    const described = groups.flatMap(({ sources }) => Object.entries(sources));
    expect(described.map(([id]) => id).sort()).toEqual(listed.sort());
    described.forEach(([, { use, license }]) => {
      [use, license].forEach((text) => expect(text).toMatch(/\S/));
    });
  });
});

describe('trip link', () => {
  const versions = `m=${METHODOLOGY_VERSION}&d=${DATA_VERSION}`;

  it('leaves out defaults but pins the versions', () => {
    expect(tripUrl('en', {
      airports: ['PRG', 'JFK'], isReturn: false, cabin: 'Y', passengers: 1,
    })).toBe(`/en/flight?legs=PRG-JFK&${versions}`);
  });

  it('writes a return with a stop as four legs, each with the aircraft', () => {
    expect(tripUrl('en', {
      airports: ['PRG', 'FRA', 'JFK'], isReturn: true, cabin: 'J', passengers: 2, aircraft: 'B789',
    })).toBe('/en/flight?legs=PRG-FRA:B789,FRA-JFK:B789,JFK-FRA:B789,FRA-PRG:B789'
      + `&cabin=J&pax=2&${versions}`);
  });

  it('offers exactly the aircraft that have fuel data', () => {
    const tables = data<{ aircraft: Record<string, unknown> }>('aircraft.json');
    expect(Object.keys(AIRCRAFT_NAMES).sort()).toEqual(Object.keys(tables.aircraft).sort());
  });
});
