---
title: How it works
pageTitle: How the carbon footprint of a flight is calculated
lead: Routeprint estimates how much fuel your flight burns, works out your share of it, and adds up what that does to the climate.
---

## In five steps

1. **Distance.** We take the shortest distance between the two airports and add {detour}, because aircraft rarely fly the shortest route.
2. **Fuel.** A performance model tells how much fuel the aircraft burns, first for taxi, takeoff and landing, then for climb, cruise and descent. On a short flight the takeoff is spread over fewer kilometers, so each kilometer takes more fuel.
3. **Your share.** Cargo gets its part of the fuel. The rest is divided among the occupied seats by the space they take, so a business seat counts for more than an economy seat.
4. **CO₂.** We count the CO₂ from burning your share of the fuel, and the emissions from producing that fuel.
5. **High-altitude effects.** Contrails and nitrogen oxides also warm the climate. We add them as a multiple of the CO₂ from burning the fuel.

Every result shows these steps with its own numbers under "How is this calculated?". [See them for Prague to New York](/en/flight?legs=PRG-JFK#explain).

## The values we use

| What | Value | Source |
|---|---|---|
| Position of airports | One point per airport | {source.airports} |
| Radius of the Earth, for the shortest distance | {earthRadius}&nbsp;km | {source.earthRadiusKm} |
| Distance flown | {distanceFactor} × the shortest distance | {source.distanceFactor} |
| Fuel burned | By aircraft type and distance | {source.fuel} |
| Passengers' part of the fuel, narrow-body aircraft | {shareNarrow} | {source.passengerShare} |
| Passengers' part of the fuel, wide-body aircraft | {shareWideShort} when the shortest distance is below {shareWideKm}&nbsp;km, otherwise {shareWideLong} | {source.passengerShare} |
| Number of seats | By aircraft type | [Aircraft makers and our own layout](/en/sources#aircraft-seats) |
| Occupied seats | {loadFactor} | {source.loadFactor} |
| Seat area compared with economy, narrow-body: economy, premium economy, business, first | {cabinsNarrow} | {source.cabinWeights} |
| Seat area compared with economy, wide-body: economy, premium economy, business, first | {cabinsWide} | {source.cabinWeights} |
| CO₂ from burning 1&nbsp;kg of fuel | {fuelCo2}&nbsp;kg | {source.fuelCo2} |
| CO₂e from producing 1&nbsp;kg of fuel | {fuelWtt}&nbsp;kg | {source.fuelWtt} |
| CO₂ together with high-altitude effects | {nonCo2} × the CO₂ from burning the fuel | {source.nonCo2} |
| The same, high estimate | {nonCo2High} × the CO₂ from burning the fuel | {source.nonCo2High} |

CO₂e adds up CO₂ and other climate effects, expressed as the amount of CO₂ that warms as much.

A narrow-body aircraft has one aisle and usually flies short and medium distances. A wide-body aircraft has two aisles and flies long distances.

## Which aircraft we assume

Airlines' schedules are not open data, so we do not know which aircraft flies your route. Unless you choose one, we use a typical aircraft for the distance flown (source: {source.defaultAircraft}):

| Distance flown | Aircraft |
|---|---|
| Below {aircraftKm1}&nbsp;km | {aircraft1} |
| {aircraftKm1} to {aircraftKm2}&nbsp;km | {aircraft2} |
| {aircraftKm2}&nbsp;km or more | {aircraft3} |

Because of this, two routes of almost the same length can have clearly different results when a boundary lies between them. The same can happen on wide-body aircraft at {shareWideKm}&nbsp;km of shortest distance, where the passengers' part of the fuel changes.

Outside the distances we simulated for an aircraft, we estimate the fuel from the nearest values, and the result says so.

## Why there is a range

Scientists agree that flying warms the climate more than its CO₂ alone does, but not yet by how much. The low end of the range leaves out high-altitude effects. The high end uses the high estimate for high-altitude effects. The number in between uses the UK Government's central value.

The range covers only this question. It does not cover the actual aircraft, how full it is, the weather or the route on the day.

## How close it is

We compare our results with Google's Travel Impact Model, version 2.0.0, which counts burning and producing the fuel but no high-altitude effects. On the same basis, our economy results for 18 sample flights and routes, and our business results for the 12 longer ones, are all within 25% of Google's. An automatic test repeats this comparison with every change.

It is not a fully independent check: we chose the typical aircraft with the help of the same comparison, and some values above come from Google's model. We left out London to Istanbul, because both narrow- and wide-body aircraft fly there.

## What is not counted

- Building the aircraft and running the airports. We plan to add them as a separate part.
- Meals and other services on board.
- Travel to and from the airport.
- Differences between airlines, such as their own seat plans or how full their flights are.

## What we compare it with

| Comparison | Value | Source |
|---|---|---|
| Yearly climate budget of one person in {budgetYear}, for staying within 1.5&nbsp;°C | {budget}&nbsp;kg CO₂e | {source.yearlyBudget} |
| Average person worldwide, {worldYear} | {world}&nbsp;kg CO₂e per year | {source.worldAverage} |
| Average gasoline SUV on UK roads, driving and producing the gasoline | {suv}&nbsp;kg CO₂e per km | {source.averageSuv} |
| Hot bath, {bathLiters}&nbsp;liters warmed from {bathCold}&nbsp;°C to {bathWarm}&nbsp;°C by a gas boiler without a hot water tank, with an estimated efficiency of {boiler} | {bath}&nbsp;kg CO₂e | {source.bathWater}, {source.boilerEfficiency}, {source.naturalGas} |

The budget covers what a household consumes, such as food, housing and all travel. The world average covers all greenhouse gas emissions, without land use, divided by the number of people. None of these values includes high-altitude effects, while a result includes them unless you choose "CO₂ only".

## Versions

A link to a result remembers the version of the methodology and of the data, so it keeps showing the same number after we improve the calculation.

| Methodology | What changed |
|---|---|
| 2026.1 | First version |

The parameter files, the code and our reasons for each decision are [on GitHub](https://github.com/menion/routeprint).
