"""Build the airport files of a data version from the OurAirports CSV (public domain).

Keeps airports with an IATA code and scheduled service. coords.json is small and loads with the
planner; airports.json adds what the search needs and loads when a search field first gets focus,
at once when the form already has text, or on the planner once the calculation data is there, for
the city names.
Input: https://davidmegginson.github.io/ourairports-data/airports.csv
Run: python build_airports.py airports.csv YYYY-MM-DD(retrieved) web/public/data/<data-version>
"""

import csv
import hashlib
import io
import json
import re
import sys
from pathlib import Path

URL = 'https://davidmegginson.github.io/ourairports-data/airports.csv'
# Airport size, large first: the search adds it to how well the name matches.
RANK = {'large_airport': 0, 'medium_airport': 1}


def write(path: Path, rows: list[str], brackets: str) -> None:
    """One airport per line keeps the files readable in diffs."""
    path.write_text(brackets[0] + '\n' + ',\n'.join(rows) + '\n' + brackets[1] + '\n',
                    encoding='utf-8', newline='\n')


def record_source(
        folder: Path, key: str, name: str, url: str, retrieved: str, raw: bytes) -> None:
    """Adds a dataset to sources.json, or replaces its entry, and keeps the others."""
    path = folder / 'sources.json'
    sources = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
    sources[key] = {
        'name': name, 'url': url, 'retrieved': retrieved, 'sha256': hashlib.sha256(raw).hexdigest(),
    }
    path.write_text(json.dumps(sources, indent=2) + '\n', encoding='utf-8', newline='\n')


def city_and_other_names(row: dict[str, str]) -> tuple[str, str]:
    """Moves a note in brackets from the city to the other names: "Ibiza (Eivissa)".

    Drops province codes like "Venezia (VE)", notes the row has already and web addresses.
    """
    city, note = re.fullmatch(r'(.*?)\s*(?:\((.*)\))?', row['municipality']).groups()
    others = [item.strip() for item in row['keywords'].split(',') if '://' not in item]
    known = ' '.join([row['name'], city, *others]).lower()
    if note and len(note) > 2 and note.lower() not in known:
        others.append(note)
    return city, ', '.join(filter(None, others))


def main(source: str, retrieved: str, out: str) -> None:
    raw = Path(source).read_bytes()
    airports = sorted(
        (row for row in csv.DictReader(io.StringIO(raw.decode('utf-8'), newline=''))
         if row['iata_code'] and row['scheduled_service'] == 'yes' and row['type'] != 'closed'),
        key=lambda row: row['iata_code'],
    )
    codes = [row['iata_code'] for row in airports]
    if len(codes) < 3000 or len(set(codes)) != len(codes):
        raise SystemExit(
            f'{len(codes)} airports, {len(set(codes))} different codes: check the input')

    def dump(value: object) -> str:
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

    folder = Path(out)
    folder.mkdir(parents=True, exist_ok=True)
    write(folder / 'coords.json', [
        f'{dump(row["iata_code"])}:'
        + dump([round(float(row['latitude_deg']), 4), round(float(row['longitude_deg']), 4)])
        for row in airports
    ], '{}')
    # Columns: code, name, city, country, rank, other names.
    write(folder / 'airports.json', [
        dump([row['iata_code'], row['name'], city, row['iso_country'], RANK.get(row['type'], 2),
              others])
        for row in airports
        for city, others in [city_and_other_names(row)]
    ], '[]')
    # The city names depend on this data: run fetch_places.py and build_cities.py again.
    record_source(folder, 'airports', 'OurAirports', URL, retrieved, raw)
    print(f'{len(airports)} airports')


if __name__ == '__main__':
    main(*sys.argv[1:])
