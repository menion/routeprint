---
title: So funktioniert’s
pageTitle: So wird der CO₂-Fußabdruck eines Fluges berechnet
lead: Routeprint schätzt, wie viel Treibstoff Ihr Flug verbrennt, berechnet Ihren Anteil daran und rechnet zusammen, wie sich das auf das Klima auswirkt.
---

## In fünf Schritten

1. **Entfernung.** Grundlage ist die kürzeste Entfernung zwischen den beiden Flughäfen. Dazu kommen {detour}, weil Flugzeuge selten die kürzeste Strecke fliegen.
2. **Treibstoff.** Ein Flugleistungsmodell gibt an, wie viel Treibstoff das Flugzeug verbrennt, zuerst für Rollen, Start und Landung, dann für Steigflug, Reiseflug und Sinkflug. Auf einem kurzen Flug verteilt sich der Start auf weniger Kilometer, deshalb ist der Verbrauch pro Kilometer höher.
3. **Ihr Anteil.** Ein Teil des Treibstoffs entfällt auf die Fracht. Der Rest wird auf die besetzten Sitze verteilt, nach der Fläche, die sie einnehmen. Ein Business-Sitz zählt deshalb mehr als ein Economy-Sitz.
4. **CO₂.** Gezählt werden das CO₂ aus der Verbrennung Ihres Anteils am Treibstoff und die Emissionen aus der Herstellung dieses Treibstoffs.
5. **Wirkungen in großer Höhe.** Auch Kondensstreifen und Stickoxide erwärmen das Klima. Sie werden als Vielfaches des CO₂ aus der Verbrennung des Treibstoffs hinzugerechnet.

Jedes Ergebnis zeigt diese Schritte mit seinen eigenen Zahlen unter „Wie wird das berechnet?“. [Die Schritte für Prag–New York ansehen](/de/flight?legs=PRG-JFK#explain).

## Die Werte, die wir verwenden

| Was | Wert | Quelle |
|---|---|---|
| Lage der Flughäfen | Ein Punkt pro Flughafen | {source.airports} |
| Radius der Erde, für die kürzeste Entfernung | {earthRadius}&nbsp;km | {source.earthRadiusKm} |
| Geflogene Strecke | {distanceFactor} × die kürzeste Entfernung | {source.distanceFactor} |
| Verbrannter Treibstoff | Nach Flugzeugtyp und Entfernung | {source.fuel} |
| Anteil der Passagiere am Treibstoff, Schmalrumpf&shy;flugzeuge | {shareNarrow} | {source.passengerShare} |
| Anteil der Passagiere am Treibstoff, Großraum&shy;flugzeuge | {shareWideShort}, wenn die kürzeste Entfernung unter {shareWideKm}&nbsp;km liegt, sonst {shareWideLong} | {source.passengerShare} |
| Zahl der Sitze | Nach Flugzeugtyp | [Flugzeughersteller und unser eigener Sitzplan](/de/sources#aircraft-seats) |
| Besetzte Sitze | {loadFactor} | {source.loadFactor} |
| Fläche pro Sitz im Vergleich zur Economy, Schmalrumpf&shy;flugzeuge: Economy, Premium Economy, Business, First | {cabinsNarrow} | {source.cabinWeights} |
| Fläche pro Sitz im Vergleich zur Economy, Großraum&shy;flugzeuge: Economy, Premium Economy, Business, First | {cabinsWide} | {source.cabinWeights} |
| CO₂ aus der Verbrennung von 1&nbsp;kg Treibstoff | {fuelCo2}&nbsp;kg | {source.fuelCo2} |
| CO₂e aus der Herstellung von 1&nbsp;kg Treibstoff | {fuelWtt}&nbsp;kg | {source.fuelWtt} |
| CO₂ zusammen mit den Wirkungen in großer Höhe | {nonCo2} × das CO₂ aus der Verbrennung des Treibstoffs | {source.nonCo2} |
| Dasselbe, hohe Schätzung | {nonCo2High} × das CO₂ aus der Verbrennung des Treibstoffs | {source.nonCo2High} |

CO₂e fasst CO₂ und andere Wirkungen auf das Klima zusammen, ausgedrückt als die Menge CO₂, die genauso stark erwärmt.

Ein Schmalrumpfflugzeug hat einen Gang und fliegt meist kurze und mittlere Strecken. Ein Großraumflugzeug hat zwei Gänge und fliegt lange Strecken.

## Welches Flugzeug wir annehmen

Die Flugpläne der Fluggesellschaften sind keine offenen Daten, wir wissen also nicht, welches Flugzeug auf Ihrer Strecke fliegt. Wenn Sie keines wählen, wird ein Flugzeug verwendet, das für die geflogene Strecke üblich ist (Quelle: {source.defaultAircraft}):

| Geflogene Strecke | Flugzeug |
|---|---|
| Unter {aircraftKm1}&nbsp;km | {aircraft1} |
| {aircraftKm1} bis {aircraftKm2}&nbsp;km | {aircraft2} |
| {aircraftKm2}&nbsp;km oder mehr | {aircraft3} |

Deshalb können zwei fast gleich lange Strecken deutlich unterschiedliche Ergebnisse haben, wenn eine Grenze dazwischenliegt. Dasselbe kann bei Großraumflugzeugen bei {shareWideKm}&nbsp;km kürzester Entfernung passieren, wo sich der Anteil der Passagiere am Treibstoff ändert.

Außerhalb der Entfernungen, die wir für ein Flugzeug simuliert haben, wird der Treibstoff aus den nächstliegenden Werten geschätzt, und das Ergebnis weist darauf hin.

## Warum es eine Spanne gibt

Die Wissenschaft ist sich einig, dass Fliegen das Klima stärker erwärmt als sein CO₂ allein, aber noch nicht darüber, um wie viel. Das untere Ende der Spanne lässt die Wirkungen in großer Höhe weg. Das obere Ende verwendet dafür die hohe Schätzung. Die Zahl dazwischen verwendet den mittleren Wert der britischen Regierung.

Die Spanne bezieht sich nur auf diese Frage. Sie berücksichtigt nicht das tatsächliche Flugzeug, seine Auslastung, das Wetter oder die Route am jeweiligen Tag.

## Wie gut die Ergebnisse übereinstimmen

Wir vergleichen unsere Ergebnisse mit dem Travel Impact Model von Google, Version 2.0.0, das die Verbrennung und die Herstellung des Treibstoffs zählt, aber keine Wirkungen in großer Höhe. Auf derselben Grundlage weichen unsere Economy-Ergebnisse für 18 Beispielflüge und -strecken und unsere Business-Ergebnisse für die 12 längeren davon alle um höchstens 25&nbsp;% von denen von Google ab. Ein automatischer Test wiederholt diesen Vergleich bei jeder Änderung.

Das ist keine völlig unabhängige Prüfung: Die üblichen Flugzeuge haben wir mithilfe desselben Vergleichs gewählt, und einige der Werte oben stammen aus dem Modell von Google. London–Istanbul haben wir weggelassen, weil dort sowohl Schmalrumpf- als auch Großraumflugzeuge fliegen.

## Was nicht mitgezählt wird

- Der Bau der Flugzeuge und der Betrieb der Flughäfen. Wir planen, sie als eigenen Teil hinzuzufügen.
- Essen und andere Leistungen an Bord.
- Der Weg zum und vom Flughafen.
- Unterschiede zwischen Fluggesellschaften, zum Beispiel eigene Sitzpläne oder wie voll ihre Flüge sind.

## Womit das Ergebnis verglichen wird

| Vergleich | Wert | Quelle |
|---|---|---|
| Jährliches Klimabudget einer Person im Jahr {budgetYear}, wenn sich die Erde um höchstens 1,5&nbsp;°C erwärmen soll | {budget}&nbsp;kg CO₂e | {source.yearlyBudget} |
| Weltweiter Durchschnitt pro Person, {worldYear} | {world}&nbsp;kg CO₂e pro Jahr | {source.worldAverage} |
| Durchschnittlicher Benzin-SUV auf britischen Straßen, Fahren und Herstellung des Benzins | {suv}&nbsp;kg CO₂e pro km | {source.averageSuv} |
| Heißes Vollbad, {bathLiters}&nbsp;Liter, von {bathCold}&nbsp;°C auf {bathWarm}&nbsp;°C erwärmt mit einer Gasheizung ohne Warmwasserspeicher (geschätzter Wirkungsgrad {boiler}) | {bath}&nbsp;kg CO₂e | {source.bathWater}, {source.boilerEfficiency}, {source.naturalGas} |

Das Budget umfasst, was ein Haushalt verbraucht, zum Beispiel Essen, Wohnen und die gesamte Mobilität. Der weltweite Durchschnitt umfasst alle Treibhausgasemissionen ohne Landnutzung, geteilt durch die Zahl der Menschen. Keiner dieser Werte enthält Wirkungen in großer Höhe, ein Ergebnis dagegen schon, wenn Sie nicht „Nur CO₂“ wählen.

## Versionen

Ein Link zu einem Ergebnis enthält die Version der Methodik und der Daten. Er zeigt deshalb auch dann noch dieselbe Zahl, wenn wir die Berechnung verbessert haben.

| Methodik | Was sich geändert hat |
|---|---|
| 2026.1 | Erste Version |

Die Parameterdateien, der Code und unsere Gründe für jede Entscheidung stehen [auf GitHub](https://github.com/menion/routeprint) (auf Englisch).
