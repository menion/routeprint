"""Fetch the places that may be the cities of the airports from Wikidata (CC0), for build_cities.py.

Asks for every place with the English name of a city in airports.json, and for the titles of its
Wikipedia articles. The service is live, so the saved answer is the input that build_cities.py
records. Run: python fetch_places.py web/public/data/<data-version> places.json
"""

import csv
import http.client
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from build_cities import MAX_KM, URL, WIKIS, distance_km, names_of_city

HEADERS = {'User-Agent': 'airport-city-names/1.0 (python-urllib)', 'Accept': 'text/csv'}
# Places with fewer articles have hardly any names in other languages.
MIN_ARTICLES = 5

# Settlements, municipalities (Seville), special municipalities of Taiwan (Kaohsiung) and
# county-level cities of China (Dunhuang): Wikidata does not count the others as settlements.
CITIES = {'wd:Q486972', 'wd:Q15284', 'wd:Q2225003', 'wd:Q1070990'}
ISLAND = 'wd:Q23442'
METROPOLITAN_AREA = 'wd:Q1907114'

# Runs a query in the order written: the service's own order takes minutes.
AS_WRITTEN = 'hint:Query hint:optimizer "None" .'

PLACES = """SELECT ?name ?kind ?place ?at ?articles WHERE {
  """ + AS_WRITTEN + """
  VALUES ?name { %s }
  { ?place rdfs:label ?name . BIND("label" AS ?kind) }
  UNION { ?place skos:altLabel ?name . BIND("alias" AS ?kind) }
  ?place wikibase:sitelinks ?articles . FILTER(?articles >= """ + str(MIN_ARTICLES) + """)
  ?place wdt:P625 ?at .
}"""

TITLES = """SELECT ?place ?wiki ?title WHERE {
  """ + AS_WRITTEN + """
  VALUES ?place { %s }
  VALUES ?wiki { """ + ' '.join(f'<https://{wiki}.wikipedia.org/>' for wiki in WIKIS) + """ }
  ?article schema:about ?place ; schema:isPartOf ?wiki ; schema:name ?title .
}"""

TYPES = """SELECT ?place ?type WHERE {
  """ + AS_WRITTEN + """
  VALUES ?place { %s }
  ?place wdt:P31 ?type .
}"""

# Not a province, a ship or a station with the same name.
PLACE_TYPES = """SELECT DISTINCT ?type ?class WHERE {
  """ + AS_WRITTEN + """
  VALUES ?type { %s }
  ?type wdt:P279* ?class .
  VALUES ?class { """ + ' '.join([*sorted(CITIES), ISLAND, METROPOLITAN_AREA]) + """ }
}"""

# Brazilian names that differ from the Portuguese article, such as "Moscou".
BRAZILIAN = """SELECT ?place ?name WHERE {
  """ + AS_WRITTEN + """
  VALUES ?place { %s }
  ?place rdfs:label ?name . FILTER(LANG(?name) = "pt-br")
}"""


def ask(query: str) -> list[list[str]]:
    request = urllib.request.Request(
        URL, data=urllib.parse.urlencode({'query': query}).encode(), headers=HEADERS)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                answer = io.StringIO(response.read().decode('utf-8'))
            # The service can fail in the middle of an answer and write the error into it.
            header, *rows = csv.reader(answer, strict=True)
            if any(len(row) != len(header) for row in rows):
                raise ValueError('incomplete answer')
            return rows
        except (OSError, http.client.HTTPException, csv.Error, ValueError) as error:
            headers = getattr(error, 'headers', None)
            # Seconds; a date is also allowed there, but the service does not send one.
            retry_after = (headers and headers.get('Retry-After')) or ''
            pause = int(retry_after) if retry_after.isdigit() else 5 * (attempt + 1)
            print(f'  {error!r}, again in {pause} s', flush=True)
            time.sleep(pause)
    raise SystemExit('Wikidata does not answer')


def ask_all(title: str, query: str, values: list[str], size: int) -> list[list[str]]:
    """Splits the values into parts the service can answer in time, two at once."""
    parts = [values[start:start + size] for start in range(0, len(values), size)]
    with ThreadPoolExecutor(2) as pool:
        rows = [row for part in pool.map(lambda part: ask(query % ' '.join(part)), parts)
                for row in part]
    print(f'{title}: {len(rows)} rows for {len(values)}', flush=True)
    return rows


def id_of(address: str) -> str:
    return address.rsplit('/', 1)[1]


def titles_of(ids: list[str]) -> dict[str, dict[str, str]]:
    """The names of each place by language: article titles, and the Brazilian name."""
    values = [f'wd:{place}' for place in sorted(ids)]
    titles: dict[str, dict[str, str]] = {place: {} for place in ids}
    for place, wiki, title in ask_all('titles', TITLES, values, 400):
        titles[id_of(place)][wiki.removeprefix('https://').split('.')[0]] = title
    for place, name in ask_all('Brazilian names', BRAZILIAN, values, 400):
        titles[id_of(place)]['pt-br'] = name
    return titles


def main(folder: str, out: str) -> None:
    airports = json.loads(Path(folder, 'airports.json').read_text(encoding='utf-8'))
    coords = json.loads(Path(folder, 'coords.json').read_text(encoding='utf-8'))
    airports_of: dict[str, list[list[float]]] = {}
    for code, _, city, *_ in airports:
        for name in {name for part in names_of_city(city) for name in part if name}:
            airports_of.setdefault(name, []).append(coords[code])

    places: dict[str, dict] = {}
    literals = [json.dumps(name, ensure_ascii=False) + tag for name in sorted(airports_of)
                for tag in ('@en', '@mul')]
    for name, kind, place, point, articles in ask_all('places', PLACES, literals, 300):
        # Coordinates on the Moon or Mars start with the address of that body.
        if not point.startswith('Point('):
            continue
        at = [float(value) for value in point.removeprefix('Point(').rstrip(')').split()][::-1]
        if all(distance_km(at, airport) > MAX_KM for airport in airports_of[name]):
            continue
        entry = places.setdefault(id_of(place), {
            'at': at, 'articles': int(articles), 'label': [], 'alias': []})
        if name not in entry[kind]:
            entry[kind].append(name)

    types = ask_all('types', TYPES, [f'wd:{place}' for place in sorted(places)], 400)
    type_ids = sorted({f'wd:{id_of(kind)}' for _, kind in types})
    classes: dict[str, set[str]] = {}
    for kind, parent in ask_all('types of places', PLACE_TYPES, type_ids, 100):
        classes.setdefault(kind, set()).add(f'wd:{id_of(parent)}')
    # A metropolitan area counts as a settlement too; Berlin is one, but also a city.
    kinds: dict[str, set[bool]] = {}
    for place, kind in types:
        if kind in classes and METROPOLITAN_AREA not in classes[kind]:
            kinds.setdefault(id_of(place), set()).add(bool(classes[kind] & CITIES))
    places = {place: {**entry, 'isCity': True in kinds[place]}
              for place, entry in places.items() if place in kinds}

    for place, titles in titles_of(list(places)).items():
        places[place]['titles'] = titles
    for entry in places.values():
        entry['label'].sort()
        entry['alias'].sort()
    Path(out).write_text(json.dumps(places, ensure_ascii=False, indent=0, sort_keys=True) + '\n',
                         encoding='utf-8', newline='\n')
    print(f'{len(places)} places')


if __name__ == '__main__':
    main(*sys.argv[1:])
