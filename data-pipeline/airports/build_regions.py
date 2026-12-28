"""Build the regions and islands that the airport search knows from OurAirports and Wikidata (CC0).

regions.csv lists official regions, by their code in OurAirports, and islands and groups of islands,
by their airports where they are not a region: reviewed by hand. Areas without an agreed border,
such as Patagonia, are left out. A name is the title of the Wikipedia article, as for the cities,
with further usual names of ours; the search accepts the English ones on every page.
Input: regions.json by fetch_regions.py, and the CSV that build_airports.py reads.
Run: python build_regions.py regions.json airports.csv YYYY-MM-DD(retrieved)
    web/public/data/<data-version>
"""

import csv
import hashlib
import io
import json
import re
import sys
from pathlib import Path

from build_airports import is_in_data, record_source, write
from build_cities import LOCALES, URL, local_name

# "Autonome Region Sizilien", "Estado de Bahía", "Préfecture d'Okinawa"
OFFICIAL = re.compile(
    r'^(?:(?:Autonome (?:Region|Gemeinschaft)|Land|Präfektur|Prefektura'
    r'|(?:Estado|Provincia|Prefectura|Región) del?'
    r'|(?:État|Province|Région|Communauté forale) de'
    r'|(?:Região Autônoma|Comunidade Autónoma) d[ao])\s+|Préfecture d[\'’])')
# Reviewed: these airports have the code of a neighboring region in OurAirports.
REGION_OF = {'LLV': 'CN-14', 'PGH': 'IN-UT', 'YCU': 'CN-14'}
# By language and Wikidata id: the title is not the usual name, or it means another place, such as
# "Vancouver" for the island and "Nordkap" for the Northern Cape.
CORRECTIONS = {
    'cs': {'Q19770': 'Sečuán', 'Q170479': 'Ostrov Vancouver', 'Q66278313': 'Džammú a Kašmír'},
    'de': {'Q132418': 'Northern Cape', 'Q160284': 'Free State'},
    'fr': {'Q132418': 'Northern Cape'},
    'pt-br': {'Q1384': 'Nova York', 'Q13869': 'Palawan', 'Q13947': 'Centro-Vale do Loire'},
}
# Further usual names for the search, by language; the English ones count on every page.
OTHER_NAMES = {
    'en': {
        'Q782': ['Hawaiian Islands'],
        'Q1223': ['Washington State'],
        'Q1237': ['Alto Adige'],
        'Q1447': ['Puglia'],
        'Q3812': ['Celebes'],
        'Q5765': ['Balearics'],
        'Q5813': ['Canaries'],
        'Q8828': ['Majorca'],
        'Q22048': ['Orissa'],
        'Q25231': ['Spitsbergen'],
        'Q42314': ['Channel Isles'],
        'Q47134': ['Shetlands'],
        'Q165956': ['North West Province'],
        'Q18578267': ['Burgundy'],
    },
    'cs': {
        'Q782': ['Havajské ostrovy'],
        'Q1237': ['Jižní Tyrolsko'],
        'Q5765': ['Baleárské ostrovy'],
        'Q19770': ["S'-čchuan"],
        'Q25263': ['Azorské ostrovy'],
        'Q38095': ['Galapážské ostrovy'],
        'Q40888': ['Andamanské ostrovy'],
        'Q47134': ['Shetlandské ostrovy'],
        'Q100166': ['Orknejské ostrovy'],
        'Q171132': ['Kykladské ostrovy'],
        'Q186822': ['Lofotské ostrovy'],
    },
    'de': {
        'Q1198': ['NRW'],
        'Q1522': ['Neumexiko'],
        'Q1952': ['Neuschottland'],
        'Q1965': ['Neubraunschweig'],
        'Q1973': ['Britisch-Kolumbien'],
        'Q1978': ['Prinz-Edward-Insel'],
        'Q2007': ['Nordwestterritorien'],
        'Q3206': ['Westaustralien'],
        'Q3224': ['Neusüdwales'],
        'Q4478': ['Pandschab'],
        'Q5813': ['Kanaren'],
        'Q19770': ['Sezuan'],
        'Q22424': ['Pandschab'],
        'Q35715': ['Südaustralien'],
        'Q100166': ['Orkneyinseln'],
        'Q170479': ['Vancouver-Insel', 'Insel Vancouver'],
        'Q18578267': ['Burgund'],
    },
    'es': {
        'Q25': ['País de Gales'],
        'Q1237': ['Tirol del Sur'],
        'Q1371': ['Virginia del Oeste'],
        'Q3934': ['Principado de Asturias'],
        'Q3995': ['Euskadi'],
        'Q4018': ['Comunidad Foral de Navarra'],
        'Q35715': ['Australia del Sur'],
        'Q42314': ['Islas Anglonormandas'],
        'Q118863': ['Isla del Norte'],
        'Q120755': ['Isla del Sur'],
    },
    'fr': {
        'Q1237': ['Tyrol du Sud'],
        'Q3206': ["Australie de l'Ouest"],
        'Q15104': ['PACA'],
        'Q25231': ['Spitzberg'],
        'Q35715': ['Australie du Sud'],
    },
    'pt-br': {
        'Q1237': ['Tirol do Sul'],
        'Q35715': ['Austrália do Sul'],
        'Q118863': ['Ilha do Norte'],
        'Q120755': ['Ilha do Sul'],
        'Q170479': ['Ilha de Vancouver'],
    },
}


def main(source: str, airports: str, retrieved: str, out: str) -> None:
    raw = Path(source).read_bytes()
    titles = json.loads(raw)
    folder = Path(out)
    rows = json.loads((folder / 'airports.json').read_text(encoding='utf-8'))
    codes = {code for code, *_ in rows}
    csv_raw = Path(airports).read_bytes()
    sources = json.loads((folder / 'sources.json').read_text(encoding='utf-8'))
    if hashlib.sha256(csv_raw).hexdigest() != sources['airports']['sha256']:
        raise SystemExit('airports.csv is not the one that airports.json was built from')
    by_region: dict[str, list[str]] = {}
    for row in filter(is_in_data, csv.DictReader(io.StringIO(csv_raw.decode('utf-8'), newline=''))):
        code = row['iata_code']
        by_region.setdefault(REGION_OF.get(code, row['iso_region']), []).append(code)

    text = Path(__file__).with_name('regions.csv').read_text(encoding='utf-8')
    regions = []
    for row in csv.DictReader(text.splitlines()):
        inside = by_region.get(row['region'], []) if row['region'] else row['airports'].split()
        if not inside or set(inside) - codes:
            raise SystemExit(f'{row["name"]}: no airports, or some that are not in the data')
        if not titles[row['id']]:
            raise SystemExit(f'{row["name"]}: no names in Wikidata, check the id')
        regions.append((row['id'], row['name'], ' '.join(sorted(inside))))

    (folder / 'regions').mkdir(exist_ok=True)
    for locale in ('en', *LOCALES):
        lines = []
        for place, english, inside in regions:
            title = local_name({'titles': titles[place]}, locale)
            name = CORRECTIONS.get(locale, {}).get(place) or OFFICIAL.sub('', title or english)
            others = [other for language in dict.fromkeys((locale, 'en'))
                      for other in OTHER_NAMES[language].get(place, [])]
            names = dict.fromkeys([*([] if locale == 'en' else [name]), *others])
            names.pop(english, None)
            lines.append(json.dumps(
                [inside, *names, english], ensure_ascii=False, separators=(',', ':')))
        write(folder / 'regions' / f'{locale}.json', lines, '[]')
    record_source(folder, 'regions', 'Wikidata', URL, retrieved, raw)
    print(f'{len(regions)} regions')


if __name__ == '__main__':
    main(*sys.argv[1:])
