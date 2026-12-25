"""Build per-aircraft fuel tables (LTO + climb/cruise/descent by stage length) for the engine.

Simulates a standard flight per type and distance with the Poll-Schumann aircraft performance
model in pycontrails: ISA atmosphere, no wind, fixed climb and descent rates, cruise at the
type's design Mach number, at the level that burns the least fuel for the stage among those the
aircraft can hold at its weight. Payload: the seats in SEATS at PASSENGER_LOAD_FACTOR plus belly
cargo at the pycontrails global hold load factor by distance (Dray et al.). Fuel below
3,000 ft, plus taxi and the take-off roll, is the LTO part; the rest is CCD, the same split as
EEA Tier 3.
Run: python build_fuel_tables.py OUT.json
"""

import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
import pycontrails
from pycontrails import Flight
from pycontrails.models.ps_model import PSFlight
from pycontrails.models.ps_model import ps_operational_limits as limits
from pycontrails.physics import jet, units

# Aircraft to export: ICAO type, body, highest cruise level tried (ft).
TYPES = {
    'A320': ('narrow', 35000),
    'A20N': ('narrow', 35000),
    'B738': ('narrow', 35000),
    'B38M': ('narrow', 35000),
    'A333': ('wide', 37000),
    'B789': ('wide', 39000),
    'A359': ('wide', 39000),
    'B77W': ('wide', 37000),
}

STAGES_NM = [125, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500,
             6000, 6500, 7000, 7500, 8000]

# Seats per cabin and their source; routeprint-narrow-layout is partly an assumption
# (docs/architecture.md, section 1).
SEATS = {
    'A320': ({'economy': 168, 'business': 12}, 'routeprint-narrow-layout'),
    'A20N': ({'economy': 168, 'business': 12}, 'routeprint-narrow-layout'),
    'B738': ({'economy': 164, 'business': 12}, 'routeprint-narrow-layout'),
    'B38M': ({'economy': 166, 'business': 12}, 'boeing-d6-38a004'),
    'A333': ({'economy': 264, 'business': 36}, 'airbus-ac-a330'),
    'B789': ({'economy': 262, 'business': 28}, 'boeing-d6-58333'),
    'A359': ({'economy': 267, 'business': 48}, 'airbus-ac-a350'),
    'B77W': ({'economy': 316, 'business': 42, 'first': 12}, 'boeing-d6-58329-2'),
}

LTO_CEILING_FT = 3000
# ICAO standard times in mode for taxi and the take-off roll (Annex 16, Vol. II).
TAXI_MIN = 26.0
TAKEOFF_MIN = 0.7

# Rates below 3,000 ft give about the ICAO climb-out (2.2 min) and approach (4 min) times.
CLIMB_FPM = (1400.0, 1800.0)
DESCENT_FPM = (750.0, 1800.0)
LOW_TAS_MS = 135.0
LOW_ALT_FT = 10000.0
MIN_CRUISE_FT = 15000.0
CRUISE_STEP_FT = 2000.0
DT_S = 20.0
# Same value as loadFactor in methodology 2026.1; recorded in the output file.
PASSENGER_LOAD_FACTOR = 0.83


@dataclass
class Profile:
    altitude_ft: np.ndarray
    tas_ms: np.ndarray


def ramp(cruise_ft: float, cruise_tas: float, fpm: tuple[float, float]) -> Profile:
    """Climb (or mirrored descent) from the ground to cruise, sampled every DT_S seconds."""
    steps = [0.0]
    while steps[-1] < cruise_ft:
        rate = fpm[0] if steps[-1] < LTO_CEILING_FT else fpm[1]
        steps.append(min(steps[-1] + rate * DT_S / 60.0, cruise_ft))
    alt = np.array(steps)
    frac = np.clip((alt - LOW_ALT_FT) / (cruise_ft - LOW_ALT_FT), 0.0, 1.0)
    tas = np.where(alt < LOW_ALT_FT, LOW_TAS_MS, LOW_TAS_MS + frac * (cruise_tas - LOW_TAS_MS))
    return Profile(alt, tas)


def mission(distance_m: float, cruise_ft: float, mach: float) -> Profile | None:
    """Altitude and true airspeed per step, or None if climb and descent exceed the distance."""
    cruise_tas = units.mach_number_to_tas(mach, units.m_to_T_isa(units.ft_to_m(cruise_ft)))
    climb = ramp(cruise_ft, cruise_tas, CLIMB_FPM)
    descent = ramp(cruise_ft, cruise_tas, DESCENT_FPM)
    # The landing point has no segment after it, so its speed covers no distance.
    used = (climb.tas_ms.sum() + descent.tas_ms[1:].sum()) * DT_S
    if used > distance_m:
        return None
    n_cruise = int(round((distance_m - used) / (cruise_tas * DT_S)))
    alt = np.concatenate([
        climb.altitude_ft, np.full(n_cruise, cruise_ft), descent.altitude_ft[::-1],
    ])
    tas = np.concatenate([climb.tas_ms, np.full(n_cruise, cruise_tas), descent.tas_ms[::-1]])
    return Profile(alt, tas)


def best_level(model: PSFlight, icao: str, distance_nm: float, max_ft: float) -> dict | None:
    """The stage flown at its most fuel-efficient level, or None if no level is flyable."""
    levels = np.arange(max_ft, MIN_CRUISE_FT - 1.0, -CRUISE_STEP_FT)
    flown = [simulate(model, icao, distance_nm, float(level)) for level in levels]
    return min((f for f in flown if f), key=lambda f: f['ltoKg'] + f['ccdKg'], default=None)


def simulate(model: PSFlight, icao: str, distance_nm: float, cruise_ft: float) -> dict | None:
    params = model.aircraft_engine_params[icao]
    profile = mission(distance_nm * 1852.0, cruise_ft, params.m_des)
    if profile is None:
        return None
    # March east along the equator at the true airspeed (no wind, so ground speed = TAS).
    step_m = np.concatenate([[0.0], profile.tas_ms[:-1] * DT_S])
    lon = units.m_to_longitude_distance(np.cumsum(step_m), 0.0)
    time = pd.Timestamp('2026-01-01') + pd.to_timedelta(np.arange(len(lon)) * DT_S, unit='s')
    flight = Flight(
        longitude=lon,
        latitude=np.zeros_like(lon),
        altitude_ft=profile.altitude_ft,
        time=time,
        aircraft_type=icao,
        flight_id=f'{icao}-{distance_nm}',
        n_seats=sum(SEATS[icao][0].values()),
        passenger_load_factor=PASSENGER_LOAD_FACTOR,
        cargo_load_factor=jet.cargo_load_factor(total_flight_dist=distance_nm * 1.852),
    )
    out = model.eval(flight)
    takeoff_mass = float(out['aircraft_mass'][0])
    # pycontrails caps the take-off mass at MTOW, so reaching it means the stage is out of range.
    if takeoff_mass >= params.amass_mtow - 1.0:
        return None
    # Too heavy for the level at the start of cruise.
    if out['aircraft_mass'][profile.altitude_ft.argmax()] > limits.max_allowable_aircraft_mass(
        units.ft_to_pl(cruise_ft) * 100.0, params.m_des, params.m_des, params.c_l_do,
        params.wing_surface_area, params.amass_mtow,
    ):
        return None
    burn = np.nan_to_num(np.asarray(out['fuel_burn']))
    low = below_ceiling_share(profile.altitude_ft)
    ground_kg = (params.ff_idle_sls * TAXI_MIN + params.ff_max_sls * TAKEOFF_MIN) * 60.0
    return {
        'ltoKg': float((burn * low).sum()) + ground_kg,
        'ccdKg': float((burn * (1.0 - low)).sum()),
        'cruiseFt': cruise_ft,
    }


def below_ceiling_share(alt_ft: np.ndarray) -> np.ndarray:
    """Share of each segment (point i to i+1) flown below the LTO ceiling."""
    lo = np.minimum(alt_ft[:-1], alt_ft[1:])
    hi = np.maximum(alt_ft[:-1], alt_ft[1:])
    span = np.where(hi > lo, hi - lo, 1.0)
    share = np.where(hi <= LTO_CEILING_FT, 1.0, np.clip((LTO_CEILING_FT - lo) / span, 0.0, 1.0))
    # The last point has no segment and no fuel burn.
    return np.append(share, 0.0)


def main(out_path: str) -> None:
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    model = PSFlight(params={
        'fill_low_altitude_with_isa_temperature': True,
        'fill_low_altitude_with_zero_wind': True,
        # The default of 3 mass iterations leaves long-haul fuel about 1 % high.
        'n_iter': 8,
    })
    aircraft = {}
    for icao, (body, cruise_ft) in TYPES.items():
        params = model.aircraft_engine_params[icao]
        rows = []
        levels = []
        lto = None
        for nm in STAGES_NM:
            r = best_level(model, icao, nm, min(cruise_ft, params.fl_max * 100.0))
            if r is None:
                break
            rows.append([nm, round(r['ccdKg'], 1)])
            levels.append(round(r['cruiseFt'] / 100))
            # LTO depends only weakly on stage length (take-off mass); keep the 500 NM value.
            if nm == 500:
                lto = round(r['ltoKg'], 1)
        if lto is None:
            raise SystemExit(f'{icao}: needs 500 NM range')
        aircraft[icao] = {
            'icao': icao,
            'name': f'{params.manufacturer} {params.aircraft_type}',
            'body': body,
            'ltoFuelKg': lto,
            'ccdFuelKg': rows,
            'seats': SEATS[icao][0],
            'seatsSource': SEATS[icao][1],
            'source': 'pycontrails-ps',
        }
        print(icao, 'LTO', lto, 'up to', rows[-1][0], 'NM, FL', levels, file=sys.stderr)
    with open(out_path, 'w', encoding='utf-8') as f:
        text = json.dumps({
            'generator': f'pycontrails {pycontrails.__version__} PSFlight',
            'passengerLoadFactor': PASSENGER_LOAD_FACTOR,
            'cargo': 'pycontrails global hold load factor by distance (Dray et al.)',
            'aircraft': aircraft,
        }, indent=2)
        # One [nm, kg] pair per line keeps the tables readable in diffs.
        f.write(re.sub(r'\[\s+([\d.]+),\s+([\d.]+)\s+\]', r'[\1, \2]', text) + '\n')


if __name__ == '__main__':
    main(sys.argv[1])
