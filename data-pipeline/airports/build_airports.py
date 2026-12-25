"""Build the airport files of a data version from the OurAirports CSV (public domain).

Keeps airports with an IATA code and scheduled service. coords.json is small and loads with the
planner; airports.json adds what the search needs and loads when someone starts typing.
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
# Order of equally good search results: large airports first.
RANK = {'large_airport': 0, 'medium_airport': 1}


def write(path: Path, rows: list[str], brackets: str) -> None:
    """One airport per line keeps the files readable in diffs."""
    path.write_text(brackets[0] + '\n' + ',\n'.join(rows) + '\n' + brackets[1] + '\n',
                    encoding='utf-8', newline='\n')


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
    # Columns: code, name, city, country, rank, other names. The city drops notes in brackets,
    # e.g. "Venezia (VE)".
    write(folder / 'airports.json', [
        dump([row['iata_code'], row['name'], re.sub(r'\s*\(.*\)$', '', row['municipality']),
              row['iso_country'], RANK.get(row['type'], 2), row['keywords']])
        for row in airports
    ], '[]')
    (folder / 'sources.json').write_text(json.dumps({'airports': {
        'name': 'OurAirports', 'url': URL, 'retrieved': retrieved,
        'sha256': hashlib.sha256(raw).hexdigest(),
    }}, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(f'{len(airports)} airports')


if __name__ == '__main__':
    main(*sys.argv[1:])
