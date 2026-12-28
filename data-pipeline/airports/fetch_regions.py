"""Fetch the names of the regions in regions.csv from Wikidata (CC0), for build_regions.py.

The service is live, so the saved answer is the input that build_regions.py records.
Run: python fetch_regions.py regions.json
"""

import csv
import json
import sys
from pathlib import Path

from fetch_places import titles_of


def main(out: str) -> None:
    regions = Path(__file__).with_name('regions.csv').read_text(encoding='utf-8')
    titles = titles_of([row['id'] for row in csv.DictReader(regions.splitlines())])
    Path(out).write_text(
        json.dumps(titles, ensure_ascii=False, indent=0, sort_keys=True) + '\n',
        encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main(*sys.argv[1:])
