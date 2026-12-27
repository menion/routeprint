"""Build the city names of the airports in the other languages of the site from Wikidata (CC0).

A name is the title of the Wikipedia article about the place, as Wikidata lists it. The place must
have the English name our data shows and lie near the airport; of several, a city goes before an
island, then the one with the most articles counts. Cities without an article in a language, or
with the same name, keep the English name, and an airport with only such cities is left out.
Brazilian Portuguese has no own Wikipedia: it takes the Brazilian name in Wikidata, else the title
in the Portuguese one.
Input: places.json by fetch_places.py.
Run: python build_cities.py places.json YYYY-MM-DD(retrieved) web/public/data/<data-version>
"""

import json
import math
import re
import sys
import unicodedata
from pathlib import Path

from build_airports import record_source, write

URL = 'https://query.wikidata.org/sparql'
WIKIS = ('cs', 'de', 'es', 'fr', 'pt')
LOCALES = ('cs', 'de', 'es', 'fr', 'pt-br')
# Frankfurt-Hahn is about 100 km from Frankfurt.
MAX_KM = 120
# For a city that another airport has too; there are two towns called Deer Lake in Canada.
MAX_KM_SHARED = 300
# Reviewed names, by language and airport.
CORRECTIONS = {
    'cs': {
        # The title is outdated or not the usual name, or the place has no coordinates.
        'HIA': 'Chuaj-an',
        'JAF': 'Jaffna',
        'JTR': 'Santorini',
        'KTD': 'Kitadaitōjima',
        'MAH': 'Mahón',
        'MEX': 'Mexico City',
        'MSZ': 'Moçâmedes',
        'NLU': 'Mexico City',
        'PLZ': 'Gqeberha',
        'YNJ': 'Jen-ťi',
        # The data has the suburb of the airport as the city, "Spata-Artemida" for Athens.
        'AJF': 'Sakáka',
        'ATH': 'Athény',
        'BRU': 'Brusel',
        'DJE': 'Džerba',
        'ETZ': 'Mety',
        'FSZ': 'Šizuoka',
        'GJL': 'Džidžel',
        'GRZ': 'Štýrský Hradec',
        'GWD': 'Gwádar',
        'HEA': 'Herát',
        'HLD': 'Chajlar',
        'IAR': 'Jaroslavl',
        'IEG': 'Zelená Hora',
        'ISB': 'Islámábád',
        'KCZ': 'Kóči',
        'KRK': 'Krakov',
        'LAQ': 'Bajdá',
        'LEJ': 'Lipsko',
        'LGG': 'Lutych',
        'LIN': 'Milán',
        'LJU': 'Lublaň',
        'LXA': 'Lhasa',
        'MXP': 'Milán',
        'NGO': 'Nagoja',
        'OTP': 'Bukurešť',
        'OUD': 'Udžda',
        'PTY': 'Panamá',
        'RZE': 'Řešov',
        'SPX': 'Gíza',
        'TLM': 'Tilimsán',
        'TRN': 'Turín',
        'XNN': 'Si-ning',
        'ZAG': 'Záhřeb',
    },
}


def names_of_city(city: str) -> list[list[str]]:
    """The names to look for, best first, of each city in "Raleigh/Durham" or "Luton, Luton"."""
    parts = []
    for part in re.split(r'\s*/\s*', city):
        short = part.split(',')[0].strip()
        parts.append(list(dict.fromkeys(
            [part, short, re.sub(r'\s+(?:City|Island|Atoll)$', '', short), f'{short} City'])))
    return parts


def distance_km(a: list[float], b: list[float]) -> float:
    lat_a, lon_a, lat_b, lon_b = map(math.radians, [*a, *b])
    h = (math.sin((lat_b - lat_a) / 2) ** 2
         + math.cos(lat_a) * math.cos(lat_b) * math.sin((lon_b - lon_a) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(h))


def find_place(names: list[str], at: list[float], by_name: dict[str, list[dict]]) -> dict | None:
    for name in map(str.casefold, names):
        near = [place for place in by_name.get(name, []) if distance_km(at, place['at']) <= MAX_KM]
        if near:
            # Another name counts less: "Donegal" is also the short name of its county.
            return max(near, key=lambda place: (
                place['isCity'], place['articles'] * (1 if name in place['label'] else 0.3)))
    return None


def local_name(place: dict, locale: str) -> str | None:
    titles = place['titles']
    title = titles.get(locale) or titles.get(locale.split('-')[0], '')
    # "Halifax (Nova Scotia)", "Washington, D.C."
    name = re.sub(r'\s*\(.*\)$', '', title).split(',')[0].strip()
    is_latin = all('LATIN' in unicodedata.name(letter, '') for letter in name if letter.isalpha())
    return name if name and is_latin else None


def main(source: str, retrieved: str, out: str) -> None:
    raw = Path(source).read_bytes()
    by_name: dict[str, list[dict]] = {}
    for place in json.loads(raw).values():
        place['label'] = [name.casefold() for name in place['label']]
        for name in {*place['label'], *(name.casefold() for name in place['alias'])}:
            by_name.setdefault(name, []).append(place)

    folder = Path(out)
    airports = json.loads((folder / 'airports.json').read_text(encoding='utf-8'))
    coords = json.loads((folder / 'coords.json').read_text(encoding='utf-8'))
    found = {}
    for code, _, city, *_ in airports:
        places = [find_place(names, coords[code], by_name) for names in names_of_city(city) if city]
        if any(places):
            found[code] = places
    # An airport too far from its city gets the place from another airport of the city.
    by_city = {(city, country): found[code] for code, _, city, country, *_ in airports
               if code in found}
    for code, _, city, country, *_ in airports:
        shared = by_city.get((city, country), [])
        if code not in found and shared and all(
                place and distance_km(coords[code], place['at']) <= MAX_KM_SHARED
                for place in shared):
            found[code] = shared
            print(f'{code}: {city} as for another airport')
    if len(found) < 3000:
        raise SystemExit(f'{len(found)} airports have a place: check the input')
    print(f'{len(found)} of {len(airports)} airports have a place')

    (folder / 'cities').mkdir(exist_ok=True)
    for locale in LOCALES:
        rows = []
        for code, _, city, *_ in airports:
            english = re.split(r'\s*/\s*', city)
            correction = CORRECTIONS.get(locale, {}).get(code)
            names = [correction] if correction else [
                place and local_name(place, locale) or name
                for place, name in zip(found.get(code, []), english)]
            if names and names != english:
                rows.append(f'"{code}":{json.dumps(" / ".join(names), ensure_ascii=False)}')
        write(folder / 'cities' / f'{locale}.json', rows, '{}')
        print(f'{locale}: {len(rows)} names')

    record_source(folder, 'cities', 'Wikidata', URL, retrieved, raw)


if __name__ == '__main__':
    main(*sys.argv[1:])
