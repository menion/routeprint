# Routeprint — validation

How our results compare with Google's Travel Impact Model (TIM). The comparison uses its version
2.0.0, which covers the same scope as ours.

The numbers are in `engine/test/tim-2.0.0.json`. Tests repeat the comparison on every change
(`engine/test/calibration.test.ts`): the median difference on long-haul routes has to stay within
10%, each compared figure within 25%, and the fuel of each flight below within 15%.

- **Same scope:** burning and producing the fuel, without high-altitude effects. TIM 4.0.0
  (2026-12-09) added nitrogen and sulfur oxides, water vapor and soot, so version 2.0.0 is the
  like-for-like one.
- **Not independent everywhere:** seats and fuel come from sources of their own. The CO₂ factors and
  the space of a seat are the same as in TIM, the load factor is the default of TIM 4.0.0 (83%), and
  the cargo share is our own calculation, but from the same US traffic statistics. The default
  aircraft were chosen by comparison with TIM ([architecture.md](architecture.md), A9), so the row
  for 3,700–4,500 km is a fit, not a check.
- **Left out:** LHR–IST, which narrow-body and wide-body aircraft both fly.

## Results per passenger

Our result against TIM 2.0.0:

| Group | Economy | Premium | Business |
|---|---|---|---|
| Long-haul, 9 routes: median (range) | −5% (−21 to 0) | −1% (−8 to +13) | +5% (−6 to +18) |
| Short-haul, 6 nonstop flights, range | −16 to +18% | — | — |
| 3,700–4,500 km, 3 routes, range | 0 to +18% | — | −3 to +18% |

- **TIM's "typical" figure is a poor yardstick for short routes:** it is a median over up to 20
  itineraries, connections included. PRG–MAD is 202 kg as typical, but 140–149 kg on its three
  nonstop flights; we give 153 kg.
- **One flight number has no single figure:** BA853 PRG–LHR is 85 kg in June 2026 and 103 kg in
  December; we give 100 kg. TIM uses the scheduled aircraft and a monthly load factor, and shows
  neither the type nor the seats.
- **Very short flights run low:** PRG–FRA is 53 kg against 58 and 63 kg. The distance is not the
  cause (433 km in TIM, 428 km here); airline seats, load and the fuel table remain.
- **From 3,700 to 4,500 km** the default is the B737-800. With the B787-9 the same three routes were
  16–29% low in economy and 83–124% high in business.
- **Detours:** TIM 2.0.0 uses 1.01–1.07 times the shortest distance per route, we use 1.052
  everywhere. In the dataset behind it (Teoh et al., Zenodo 8369564) the median falls from 1.10
  below 500 km to 1.03 above 5,500 km.

## Fuel tables on their own

Where TIM shows its load factor and cargo share and the airline flies one layout, the fuel of the
whole flight can be worked back from the figure per passenger and compared at the same distance. For
UA935 the result matches the B787-9 table in the TIM README within 0.1%, which validates the method.

| Flight | Type | Distance | Our fuel against TIM |
|---|---|---|---|
| UA935 LHR–LAX | B787-9 | 8,921 km | +4% |
| LX14 ZRH–JFK | A330-300 | 6,449 km | +4% |
| LY396 MAD–TLV | B737-800 | 3,593 km | +9% |
| MS778 LHR–CAI | A350-900 | 3,563 km | −12% |

TIM shows cargo shares of 0.4–0.8% on the narrow-body flights and, where it uses its distance bands,
17% at 3,563 km and 22–23% at 6,600–9,600 km on wide-bodies, against our 0.5%, 15% and 23%; at about
10,600 km it uses 31%.
