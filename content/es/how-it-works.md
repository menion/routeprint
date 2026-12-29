---
title: Cómo funciona
pageTitle: Cómo se calcula la huella de carbono de un vuelo
lead: Routeprint estima cuánto combustible quema tu vuelo, calcula qué parte te corresponde y suma lo que eso supone para el clima.
---

## En cinco pasos

1. **Distancia.** Se toma la distancia más corta entre los dos aeropuertos y se le añade un {detour}, porque los aviones rara vez vuelan por la ruta más corta.
2. **Combustible.** Un modelo de rendimiento indica cuánto combustible quema el avión, primero en el rodaje, el despegue y el aterrizaje, y después en el ascenso, el crucero y el descenso. En un vuelo corto, el despegue se reparte entre menos kilómetros, así que cada kilómetro requiere más combustible.
3. **Tu parte.** A la carga se le asigna su parte del combustible. El resto se divide entre los asientos ocupados según el espacio que requieren, así que un asiento de clase business cuenta más que uno de clase económica.
4. **CO₂.** Se cuentan el CO₂ de quemar tu parte del combustible y las emisiones de producir ese combustible.
5. **Efectos a gran altitud.** Las estelas de condensación y los óxidos de nitrógeno también calientan el clima. Se añaden como un múltiplo del CO₂ de la quema del combustible.

Cada resultado muestra estos pasos con sus propias cifras en «¿Cómo se calcula?». [Míralos para el vuelo de Praga a Nueva York](/es/flight?legs=PRG-JFK#explain).

## Los valores que usamos

| Qué | Valor | Fuente |
|---|---|---|
| Posición de los aeropuertos | Un punto por aeropuerto | {source.airports} |
| Radio de la Tierra, para la distancia más corta | {earthRadius}&nbsp;km | {source.earthRadiusKm} |
| Distancia volada | {distanceFactor} × la distancia más corta | {source.distanceFactor} |
| Combustible quemado | Según el tipo de avión y la distancia | {source.fuel} |
| Parte del combustible para los pasajeros, aviones de fuselaje estrecho | {shareNarrow} | {source.passengerShare} |
| Parte del combustible para los pasajeros, aviones de fuselaje ancho | {shareWideShort} si la distancia más corta es inferior a {shareWideKm}&nbsp;km; si no, {shareWideLong} | {source.passengerShare} |
| Número de asientos | Según el tipo de avión | [Fabricantes de aviones y nuestra propia distribución](/es/sources#aircraft-seats) |
| Asientos ocupados | {loadFactor} | {source.loadFactor} |
| Superficie del asiento en comparación con la clase económica, fuselaje estrecho: económica, económica premium, business, primera | {cabinsNarrow} | {source.cabinWeights} |
| Superficie del asiento en comparación con la clase económica, fuselaje ancho: económica, económica premium, business, primera | {cabinsWide} | {source.cabinWeights} |
| CO₂ de la quema de 1&nbsp;kg de combustible | {fuelCo2}&nbsp;kg | {source.fuelCo2} |
| CO₂e de la producción de 1&nbsp;kg de combustible | {fuelWtt}&nbsp;kg | {source.fuelWtt} |
| CO₂ junto con los efectos a gran altitud | {nonCo2} × el CO₂ de la quema del combustible | {source.nonCo2} |
| Lo mismo, estimación alta | {nonCo2High} × el CO₂ de la quema del combustible | {source.nonCo2High} |

El CO₂e suma el CO₂ y otros efectos sobre el clima, expresados como la cantidad de CO₂ que calienta lo mismo.

Un avión de fuselaje estrecho tiene un pasillo y suele recorrer distancias cortas y medias. Un avión de fuselaje ancho tiene dos pasillos y recorre distancias largas.

## Con qué avión calculamos

Los horarios de las aerolíneas no son datos abiertos, así que no sabemos qué avión vuela en tu ruta. Si no eliges uno, se usa un avión habitual para la distancia volada (fuente: {source.defaultAircraft}):

| Distancia volada | Avión |
|---|---|
| Menos de {aircraftKm1}&nbsp;km | {aircraft1} |
| De {aircraftKm1} a {aircraftKm2}&nbsp;km | {aircraft2} |
| {aircraftKm2}&nbsp;km o más | {aircraft3} |

Por eso, dos rutas de casi la misma longitud pueden tener resultados claramente distintos si entre ellas queda uno de estos límites. Lo mismo puede ocurrir en los aviones de fuselaje ancho cuando la distancia más corta ronda los {shareWideKm}&nbsp;km, donde cambia la parte del combustible para los pasajeros.

Fuera de las distancias que hemos simulado para un avión, el combustible se estima a partir de los valores más cercanos, y el resultado lo indica.

## Por qué hay un intervalo

Los científicos coinciden en que volar calienta el clima más que su CO₂ por sí solo, pero todavía no en cuánto más. El extremo inferior del intervalo no incluye los efectos a gran altitud. El extremo superior usa la estimación alta para esos efectos. La cifra intermedia usa el valor central del Gobierno del Reino Unido.

El intervalo se refiere solo a esta cuestión. No recoge el avión real, lo lleno que va, ni el tiempo o la ruta del día del vuelo.

## Cuánto coincide con otro modelo

Comparamos nuestros resultados con el Travel Impact Model de Google, versión 2.0.0, que cuenta la quema y la producción del combustible, pero no los efectos a gran altitud. Con la misma base, nuestros resultados en clase económica para 18 vuelos y rutas de ejemplo, y en clase business para los 12 más largos, difieren todos de los de Google en menos de un 25&nbsp;%. Una prueba automática repite esta comparación con cada cambio.

No es una comprobación del todo independiente: elegimos los aviones habituales con ayuda de la misma comparación, y algunos de los valores anteriores proceden del modelo de Google. Dejamos fuera la ruta de Londres a Estambul, porque en ella vuelan aviones tanto de fuselaje estrecho como de fuselaje ancho.

## Qué no se cuenta

- La fabricación del avión y el funcionamiento de los aeropuertos. Tenemos previsto añadirlos por separado.
- Las comidas y otros servicios a bordo.
- El trayecto hasta el aeropuerto y desde él.
- Las diferencias entre aerolíneas, como sus propios planos de asientos o lo llenos que van sus vuelos.

## Con qué lo comparamos

| Comparación | Valor | Fuente |
|---|---|---|
| Presupuesto climático anual de una persona en {budgetYear}, para que el calentamiento no supere los 1,5&nbsp;°C | {budget}&nbsp;kg de CO₂e | {source.yearlyBudget} |
| Media mundial por persona, {worldYear} | {world}&nbsp;kg de CO₂e al año | {source.worldAverage} |
| Media de los SUV de gasolina en las carreteras del Reino Unido, conducción y producción de la gasolina | {suv}&nbsp;kg de CO₂e por km | {source.averageSuv} |
| Baño caliente en bañera, {bathLiters}&nbsp;litros calentados de {bathCold}&nbsp;°C a {bathWarm}&nbsp;°C por una caldera de gas sin depósito de agua caliente, con una eficiencia estimada del {boiler} | {bath}&nbsp;kg de CO₂e | {source.bathWater}, {source.boilerEfficiency}, {source.naturalGas} |

El presupuesto incluye lo que consume un hogar, como la alimentación, la vivienda y todos los desplazamientos. La media mundial incluye todas las emisiones de gases de efecto invernadero, sin contar el uso del suelo, divididas entre el número de personas. Ninguno de estos valores incluye los efectos a gran altitud, mientras que un resultado los incluye si no eliges «Solo CO₂».

## Versiones

Un enlace a un resultado recuerda la versión de la metodología y la de los datos, así que sigue mostrando la misma cifra después de que mejoremos el cálculo.

| Metodología | Qué cambió |
|---|---|
| 2026.1 | Primera versión |

Los archivos de parámetros, el código y los motivos de cada decisión están [en GitHub](https://github.com/menion/routeprint).
