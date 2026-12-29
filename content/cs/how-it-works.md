---
title: Jak to funguje
pageTitle: Jak se počítá uhlíková stopa letu
lead: Routeprint odhadne, kolik paliva váš let spálí, spočítá váš podíl a sečte, co to udělá s klimatem.
---

## V pěti krocích

1. **Vzdálenost.** Základem je nejkratší vzdálenost mezi oběma letišti. Připočítá se k ní {detour}, protože letadla málokdy letí nejkratší trasou.
2. **Palivo.** Výkonnostní model udává, kolik paliva letadlo spálí, zvlášť při pojíždění, vzletu a přistání a zvlášť při stoupání, letu v cestovní výšce a klesání. Při krátkém letu se vzlet rozloží na méně kilometrů, takže na každý kilometr připadá víc paliva.
3. **Váš podíl.** Část paliva připadá na náklad. Zbytek se rozdělí mezi obsazená sedadla podle místa, které zabírají, takže sedadlo v business třídě se počítá víc než sedadlo v ekonomické.
4. **CO₂.** Počítá se CO₂ ze spálení vašeho podílu paliva a emise z výroby tohoto paliva.
5. **Účinky ve velké výšce.** Klima ohřívají také kondenzační stopy a oxidy dusíku. Přičítají se jako násobek CO₂ ze spálení paliva.

Každý výsledek ukazuje tyto kroky s vlastními čísly pod „Jak se to počítá?“. [Podívejte se na ně u letu z Prahy do New Yorku](/cs/flight?legs=PRG-JFK#explain).

## Hodnoty, které používáme

| Co | Hodnota | Zdroj |
|---|---|---|
| Poloha letišť | Jeden bod pro každé letiště | {source.airports} |
| Poloměr Země, pro nejkratší vzdálenost | {earthRadius}&nbsp;km | {source.earthRadiusKm} |
| Uletěná vzdálenost | {distanceFactor} × nejkratší vzdálenost | {source.distanceFactor} |
| Spálené palivo | Podle typu letadla a vzdálenosti | {source.fuel} |
| Část paliva připadající na cestující, úzkotrupá letadla | {shareNarrow} | {source.passengerShare} |
| Část paliva připadající na cestující, širokotrupá letadla | {shareWideShort}, když je nejkratší vzdálenost menší než {shareWideKm}&nbsp;km, jinak {shareWideLong} | {source.passengerShare} |
| Počet sedadel | Podle typu letadla | [Výrobci letadel a naše vlastní uspořádání sedadel](/cs/sources#aircraft-seats) |
| Obsazená sedadla | {loadFactor} | {source.loadFactor} |
| Plocha sedadla ve srovnání s ekonomickou třídou, úzkotrupá letadla: ekonomická, prémiová ekonomická, business, první | {cabinsNarrow} | {source.cabinWeights} |
| Plocha sedadla ve srovnání s ekonomickou třídou, širokotrupá letadla: ekonomická, prémiová ekonomická, business, první | {cabinsWide} | {source.cabinWeights} |
| CO₂ ze spálení 1&nbsp;kg paliva | {fuelCo2}&nbsp;kg | {source.fuelCo2} |
| CO₂e z výroby 1&nbsp;kg paliva | {fuelWtt}&nbsp;kg | {source.fuelWtt} |
| CO₂ spolu s účinky ve velké výšce | {nonCo2} × CO₂ ze spálení paliva | {source.nonCo2} |
| Totéž, vysoký odhad | {nonCo2High} × CO₂ ze spálení paliva | {source.nonCo2High} |

CO₂e sčítá CO₂ a další vlivy na klima. Vyjadřuje je jako množství CO₂, které ohřívá stejně.

Úzkotrupé letadlo má jednu uličku a obvykle létá na krátké a střední vzdálenosti. Širokotrupé letadlo má dvě uličky a létá na dlouhé vzdálenosti.

## S jakým letadlem počítáme

Letové řády leteckých společností nejsou otevřená data, takže nevíme, které letadlo na vaší trase létá. Pokud si žádné nevyberete, použije se letadlo obvyklé pro uletěnou vzdálenost (zdroj: {source.defaultAircraft}):

| Uletěná vzdálenost | Letadlo |
|---|---|
| Méně než {aircraftKm1}&nbsp;km | {aircraft1} |
| {aircraftKm1} až {aircraftKm2}&nbsp;km | {aircraft2} |
| {aircraftKm2}&nbsp;km a více | {aircraft3} |

Proto mohou mít dvě téměř stejně dlouhé trasy zřetelně odlišné výsledky, když mezi jejich délkami leží hranice z této tabulky. Totéž se může stát u širokotrupých letadel při nejkratší vzdálenosti {shareWideKm}&nbsp;km, kde se mění část paliva připadající na cestující.

Mimo vzdálenosti, které jsme pro dané letadlo simulovali, se palivo odhaduje z nejbližších hodnot a výsledek na to upozorní.

## Proč uvádíme rozmezí

Vědci se shodují, že létání ohřívá klima víc než jeho samotné CO₂, ale zatím ne na tom, o kolik. Dolní mez rozmezí účinky ve velké výšce vynechává. Horní mez pro ně používá vysoký odhad. Číslo mezi nimi používá střední hodnotu, kterou uvádí britská vláda.

Rozmezí se týká jen této otázky. Nezohledňuje, jaké letadlo skutečně poletí a jak bude obsazené, ani počasí a trasu v daný den.

## Jak se výsledky shodují s jiným výpočtem

Naše výsledky porovnáváme s modelem Travel Impact Model společnosti Google ve verzi 2.0.0, který počítá spálení a výrobu paliva, ale ne účinky ve velké výšce. Když započítáme totéž co Google, liší se naše výsledky od jeho výsledků nejvýše o 25&nbsp;%: v ekonomické třídě u všech 18 vzorových letů a tras, v business třídě u 12 delších z nich. Automatický test toto srovnání opakuje při každé změně.

Není to úplně nezávislá kontrola: obvyklá letadla jsme vybrali s pomocí téhož srovnání a některé hodnoty výše pocházejí z modelu Googlu. Trasu Londýn–Istanbul jsme vynechali, protože na ní létají úzkotrupá i širokotrupá letadla.

## Co nepočítáme

- Výrobu letadel a provoz letišť. Plánujeme je přidat jako samostatnou část.
- Jídlo a další služby na palubě.
- Cestu na letiště a z letiště.
- Rozdíly mezi leteckými společnostmi, například vlastní uspořádání sedadel nebo obsazenost letů.

## S čím výsledek porovnáváme

| Srovnání | Hodnota | Zdroj |
|---|---|---|
| Roční klimatický rozpočet jednoho člověka v roce {budgetYear}, má-li oteplení zůstat do 1,5&nbsp;°C | {budget}&nbsp;kg CO₂e | {source.yearlyBudget} |
| Světový průměr na osobu, {worldYear} | {world}&nbsp;kg CO₂e za rok | {source.worldAverage} |
| Průměrné benzinové SUV na britských silnicích, jízda a výroba benzinu | {suv}&nbsp;kg CO₂e na km | {source.averageSuv} |
| Horká koupel, {bathLiters}&nbsp;litrů ohřátých z {bathCold}&nbsp;°C na {bathWarm}&nbsp;°C plynovým kotlem bez zásobníku teplé vody s odhadovanou účinností {boiler} | {bath}&nbsp;kg CO₂e | {source.bathWater}, {source.boilerEfficiency}, {source.naturalGas} |

Rozpočet zahrnuje to, co domácnost spotřebuje, například jídlo, bydlení a veškeré cestování. Světový průměr zahrnuje všechny emise skleníkových plynů kromě emisí z využívání půdy, vydělené počtem lidí. Žádná z těchto hodnot neobsahuje účinky ve velké výšce, zatímco výsledek je zahrnuje, pokud nezvolíte „Jen CO₂“.

## Verze

Odkaz na výsledek si pamatuje verzi metodiky a dat, takže ukazuje stejné číslo i poté, co výpočet vylepšíme.

| Metodika | Co se změnilo |
|---|---|
| 2026.1 | První verze |

Soubory s parametry, kód a důvody všech našich rozhodnutí jsou [na GitHubu](https://github.com/menion/routeprint) (anglicky).
