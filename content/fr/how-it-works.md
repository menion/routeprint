---
title: Comment ça marche
pageTitle: Comment est calculée l’empreinte carbone d’un vol
lead: Routeprint estime la quantité de carburant que brûle votre vol, calcule la part qui vous revient et additionne ses effets sur le climat.
---

## En cinq étapes

1. **Distance.** Le point de départ est la distance la plus courte entre les deux aéroports, augmentée de {detour}, car les avions suivent rarement la route la plus courte.
2. **Carburant.** Un modèle de performance indique combien de carburant l’avion brûle, d’abord pour le roulage, le décollage et l’atterrissage, puis pour la montée, la croisière et la descente. Sur un vol court, le décollage est réparti sur moins de kilomètres&nbsp;: chaque kilomètre demande donc plus de carburant.
3. **Votre part.** Le fret reçoit sa part du carburant. Le reste est réparti entre les sièges occupés selon la place qu’ils prennent&nbsp;: un siège en classe affaires compte donc plus qu’un siège en classe économique.
4. **CO₂.** Le calcul compte le CO₂ de la combustion de votre part du carburant et les émissions de la production de ce carburant.
5. **Effets en haute altitude.** Les traînées de condensation et les oxydes d’azote réchauffent aussi le climat. Ils sont ajoutés sous la forme d’un multiple du CO₂ de la combustion du carburant.

Chaque résultat montre ces étapes avec ses propres chiffres sous «&nbsp;Comment est-ce calculé&nbsp;?&nbsp;». [Voyez-les pour un vol de Prague à New York](/fr/flight?legs=PRG-JFK#explain).

## Les valeurs que nous utilisons

| Paramètre | Valeur | Source |
|---|---|---|
| Position des aéroports | Un point par aéroport | {source.airports} |
| Rayon de la Terre, pour la distance la plus courte | {earthRadius}&nbsp;km | {source.earthRadiusKm} |
| Distance parcourue | {distanceFactor} × la distance la plus courte | {source.distanceFactor} |
| Carburant brûlé | Selon le type d’avion et la distance | {source.fuel} |
| Part du carburant attribuée aux passagers, avion à fuselage étroit | {shareNarrow} | {source.passengerShare} |
| Part du carburant attribuée aux passagers, avion à fuselage large | {shareWideShort} si la distance la plus courte est inférieure à {shareWideKm}&nbsp;km, sinon {shareWideLong} | {source.passengerShare} |
| Nombre de sièges | Selon le type d’avion | [Constructeurs d’avions et notre propre plan de cabine](/fr/sources#aircraft-seats) |
| Sièges occupés | {loadFactor} | {source.loadFactor} |
| Surface du siège par rapport à la classe économique, fuselage étroit&nbsp;: économique, économique premium, affaires, première | {cabinsNarrow} | {source.cabinWeights} |
| Surface du siège par rapport à la classe économique, fuselage large&nbsp;: économique, économique premium, affaires, première | {cabinsWide} | {source.cabinWeights} |
| CO₂ de la combustion de 1&nbsp;kg de carburant | {fuelCo2}&nbsp;kg | {source.fuelCo2} |
| CO₂e de la production de 1&nbsp;kg de carburant | {fuelWtt}&nbsp;kg | {source.fuelWtt} |
| CO₂ et effets en haute altitude ensemble | {nonCo2} × le CO₂ de la combustion du carburant | {source.nonCo2} |
| Idem, estimation haute | {nonCo2High} × le CO₂ de la combustion du carburant | {source.nonCo2High} |

Le CO₂e additionne le CO₂ et d’autres effets sur le climat, exprimés par la quantité de CO₂ qui réchaufferait autant le climat.

Un avion à fuselage étroit a un seul couloir et effectue en général des vols court-courriers et moyen-courriers. Un avion à fuselage large a deux couloirs et effectue des vols long-courriers.

## Quel avion nous prenons comme hypothèse

Les programmes de vols des compagnies aériennes ne sont pas des données ouvertes&nbsp;: nous ne savons donc pas quel avion dessert votre ligne. Si vous ne choisissez pas d’avion, le calcul utilise un avion habituel pour la distance parcourue (source&nbsp;: {source.defaultAircraft})&nbsp;:

| Distance parcourue | Avion |
|---|---|
| Moins de {aircraftKm1}&nbsp;km | {aircraft1} |
| De {aircraftKm1} à {aircraftKm2}&nbsp;km | {aircraft2} |
| {aircraftKm2}&nbsp;km ou plus | {aircraft3} |

C’est pourquoi deux lignes de longueur presque égale peuvent avoir des résultats nettement différents quand l’une de ces limites se trouve entre elles. Il peut en être de même pour les avions à fuselage large quand la distance la plus courte est proche de {shareWideKm}&nbsp;km, seuil où la part du carburant attribuée aux passagers change.

En dehors des distances que nous avons simulées pour un avion, le carburant est estimé d’après les valeurs les plus proches, et le résultat l’indique.

## Pourquoi une fourchette

Les scientifiques s’accordent à dire que l’avion réchauffe le climat plus que par son seul CO₂, mais pas encore sur l’ampleur de cet écart. Le bas de la fourchette ne compte pas les effets en haute altitude. Le haut utilise l’estimation haute pour ces effets. Le chiffre intermédiaire utilise la valeur centrale du gouvernement britannique.

La fourchette ne porte que sur cette question. Elle ne tient compte ni de l’avion réellement utilisé, ni de son taux de remplissage, ni de la météo, ni de la route suivie le jour du vol.

## Comparaison avec un autre modèle

Nous comparons nos résultats au Travel Impact Model de Google, version 2.0.0, qui compte la combustion et la production du carburant, mais pas les effets en haute altitude. Sur la même base, nos résultats en classe économique pour 18 vols et lignes pris comme exemples, et nos résultats en classe affaires pour les 12 plus longs, s’écartent tous de moins de 25&nbsp;% de ceux de Google. Un test automatique refait cette comparaison à chaque modification.

Ce n’est pas une vérification entièrement indépendante&nbsp;: nous avons choisi les avions habituels à l’aide de cette même comparaison, et certaines des valeurs ci-dessus viennent du modèle de Google. Nous avons laissé de côté la ligne Londres–Istanbul, car des avions à fuselage étroit comme à fuselage large y volent.

## Ce qui n’est pas compté

- La construction de l’avion et le fonctionnement des aéroports. Nous prévoyons de les ajouter séparément.
- Les repas et les autres services à bord.
- Les trajets pour aller à l’aéroport et en revenir.
- Les différences entre compagnies aériennes, comme leurs propres plans de cabine ou le remplissage de leurs vols.

## À quoi nous comparons le résultat

| Comparaison | Valeur | Source |
|---|---|---|
| Budget climatique annuel d’une personne en {budgetYear}, pour que le réchauffement ne dépasse pas 1,5&nbsp;°C | {budget}&nbsp;kg de CO₂e | {source.yearlyBudget} |
| Moyenne mondiale par personne, {worldYear} | {world}&nbsp;kg de CO₂e par an | {source.worldAverage} |
| SUV essence moyen sur les routes du Royaume-Uni, conduite et production de l’essence | {suv}&nbsp;kg de CO₂e par km | {source.averageSuv} |
| Bain chaud, {bathLiters}&nbsp;litres chauffés de {bathCold}&nbsp;°C à {bathWarm}&nbsp;°C par une chaudière à gaz sans ballon d’eau chaude, avec un rendement estimé à {boiler} | {bath}&nbsp;kg de CO₂e | {source.bathWater}, {source.boilerEfficiency}, {source.naturalGas} |

Le budget comprend ce qu’un ménage consomme, comme l’alimentation, le logement et tous les déplacements. La moyenne mondiale comprend toutes les émissions de gaz à effet de serre, hors utilisation des terres, divisées par le nombre d’habitants. Aucune de ces valeurs ne comprend les effets en haute altitude, alors qu’un résultat les comprend, sauf si vous choisissez «&nbsp;CO₂ seul&nbsp;».

## Versions

Un lien vers un résultat retient la version de la méthodologie et celle des données&nbsp;: il continue donc à montrer le même chiffre quand nous améliorons le calcul.

| Méthodologie | Ce qui a changé |
|---|---|
| 2026.1 | Première version |

Les fichiers de paramètres, le code et les raisons de chaque décision sont [sur GitHub](https://github.com/menion/routeprint).
