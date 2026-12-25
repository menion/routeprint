"""Passengers' part of the payload mass by body type and distance, from US DOT traffic data.

Source of passengerShare in methodology 2026.1. Input: BTS T-100 Segment (All Carriers) for one
year and its aircraft type lookup, downloaded by hand as CSV from
https://www.transtats.bts.gov/Tables.asp?QO_VQ=EEE (not stored here).
Fields: CLASS, PASSENGERS, SEATS, DEPARTURES_PERFORMED, FREIGHT, MAIL, DISTANCE, AIRCRAFT_TYPE.
Run: python passenger_share.py T_T100_SEGMENT_ALL_CARRIER.csv L_AIRCRAFT_TYPE.csv
"""

import csv
import sys
from collections import defaultdict

KG_PER_PASSENGER = 100.0
KG_PER_LB = 0.45359237
KM_PER_MILE = 1.609344
SPLIT_KM = 5500.0
# F and L: scheduled and charter passenger service, which excludes all-cargo flights.
PASSENGER_CLASSES = ('F', 'L')
WIDE = ('747', '767', '777', '787', 'A300', 'A310', 'A330', 'A340', 'A350', 'A380')
NARROW = ('717', '737', '757', 'A220', 'A318', 'A319', 'A320', 'A321', 'MD-8', 'MD-9')


def body(name: str) -> str | None:
    if any(key in name for key in WIDE):
        return 'wide'
    return 'narrow' if any(key in name for key in NARROW) else None


def main(segments: str, types: str) -> None:
    with open(types, encoding='utf-8') as f:
        names = {row[0]: row[1] for row in csv.reader(f)}
    totals: dict[tuple[str, str], list[float]] = defaultdict(lambda: [0.0, 0.0, 0.0, 0.0])
    with open(segments, encoding='utf-8') as f:
        for row in csv.DictReader(f):
            passengers, seats, departures, miles = (
                float(row[k] or 0) for k in ('PASSENGERS', 'SEATS', 'DEPARTURES_PERFORMED', 'DISTANCE')
            )
            kind = body(names.get(row['AIRCRAFT_TYPE'], ''))
            if row['CLASS'] not in PASSENGER_CLASSES or not kind:
                continue
            if min(passengers, seats, departures, miles) <= 0:
                continue
            cargo_kg = (float(row['FREIGHT'] or 0) + float(row['MAIL'] or 0)) * KG_PER_LB
            side = 'below' if miles * KM_PER_MILE < SPLIT_KM else 'from'
            for band in ('all', f'{side} {SPLIT_KM:.0f} km'):
                for i, value in enumerate((passengers, cargo_kg, seats, departures)):
                    totals[kind, band][i] += value
    for (kind, band), (passengers, cargo_kg, seats, departures) in sorted(totals.items()):
        mass = passengers * KG_PER_PASSENGER
        print(f'{kind:7}{band:15} share {mass / (mass + cargo_kg):.4f}  '
              f'load factor {passengers / seats:.3f}  departures {departures:.0f}')


if __name__ == '__main__':
    main(*sys.argv[1:])
