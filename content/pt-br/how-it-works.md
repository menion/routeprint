---
title: Como funciona
pageTitle: Como é calculada a pegada de carbono de um voo
lead: O Routeprint estima quanto combustível o seu voo queima, calcula a parte que cabe a você e soma os efeitos disso sobre o clima.
---

## Em cinco etapas

1. **Distância.** O cálculo parte da menor distância entre os dois aeroportos e acrescenta {detour}, porque os aviões raramente voam pela rota mais curta.
2. **Combustível.** Um modelo de desempenho indica quanto combustível o avião queima, primeiro no taxiamento, na decolagem e no pouso, depois na subida, no cruzeiro e na descida. Em um voo curto, o combustível da decolagem se dilui em menos quilômetros, por isso o consumo por quilômetro é maior.
3. **Sua parte.** Uma parte do combustível é atribuída à carga. O resto é dividido entre os assentos ocupados de acordo com o espaço de cada um, então um assento da classe executiva conta mais do que um da econômica.
4. **CO₂.** São contados o CO₂ da queima da sua parte do combustível e as emissões da produção desse combustível.
5. **Efeitos em grandes altitudes.** Os rastros de condensação e os óxidos de nitrogênio também aquecem o clima. Eles são somados como um múltiplo do CO₂ da queima do combustível.

Cada resultado mostra essas etapas com os números do próprio cálculo em “Como isso é calculado?”. [Veja as etapas para um voo de Praga a Nova York](/pt-br/flight?legs=PRG-JFK#explain).

## Os valores que usamos

| Parâmetro | Valor | Fonte |
|---|---|---|
| Posição dos aeroportos | Um ponto por aeroporto | {source.airports} |
| Raio da Terra, para a menor distância | {earthRadius}&nbsp;km | {source.earthRadiusKm} |
| Distância voada | {distanceFactor} × a menor distância | {source.distanceFactor} |
| Combustível queimado | Por tipo de avião e distância | {source.fuel} |
| Parte do combustível para os passageiros, aviões de fuselagem estreita | {shareNarrow} | {source.passengerShare} |
| Parte do combustível para os passageiros, aviões de fuselagem larga | {shareWideShort} se a menor distância for inferior a {shareWideKm}&nbsp;km; caso contrário, {shareWideLong} | {source.passengerShare} |
| Número de assentos | Por tipo de avião | [Fabricantes de aviões e nossa própria configuração](/pt-br/sources#aircraft-seats) |
| Assentos ocupados | {loadFactor} | {source.loadFactor} |
| Área do assento em comparação com a classe econômica, fuselagem estreita: econômica, econômica premium, executiva, primeira | {cabinsNarrow} | {source.cabinWeights} |
| Área do assento em comparação com a classe econômica, fuselagem larga: econômica, econômica premium, executiva, primeira | {cabinsWide} | {source.cabinWeights} |
| CO₂ da queima de 1&nbsp;kg de combustível | {fuelCo2}&nbsp;kg | {source.fuelCo2} |
| CO₂e da produção de 1&nbsp;kg de combustível | {fuelWtt}&nbsp;kg | {source.fuelWtt} |
| CO₂ junto com os efeitos em grandes altitudes | {nonCo2} × o CO₂ da queima do combustível | {source.nonCo2} |
| O mesmo, estimativa alta | {nonCo2High} × o CO₂ da queima do combustível | {source.nonCo2High} |

O CO₂e soma o CO₂ e outros efeitos sobre o clima, expressos como a quantidade de CO₂ que aqueceria o clima na mesma medida.

Um avião de fuselagem estreita tem um corredor e costuma voar distâncias curtas e médias. Um avião de fuselagem larga tem dois corredores e voa longas distâncias.

## Qual avião consideramos

Os dados da malha aérea das companhias não são abertos, por isso não sabemos qual avião voa na sua rota. Se você não escolher um, é usado um avião típico para a distância voada (fonte: {source.defaultAircraft}):

| Distância voada | Avião |
|---|---|
| Menos de {aircraftKm1}&nbsp;km | {aircraft1} |
| De {aircraftKm1} a {aircraftKm2}&nbsp;km | {aircraft2} |
| {aircraftKm2}&nbsp;km ou mais | {aircraft3} |

Por isso, duas rotas de comprimento quase igual podem ter resultados claramente diferentes quando um desses limites fica entre elas. O mesmo pode acontecer com aviões de fuselagem larga quando a menor distância fica perto de {shareWideKm}&nbsp;km, valor a partir do qual muda a parte do combustível para os passageiros.

Fora das distâncias que simulamos para um avião, o combustível é estimado a partir dos valores mais próximos, e o resultado informa isso.

## Por que há uma faixa

Os cientistas concordam que voar aquece o clima mais do que o CO₂ sozinho, mas ainda não há consenso sobre quanto mais. O limite inferior da faixa não inclui os efeitos em grandes altitudes. O limite superior usa a estimativa alta para esses efeitos. O número intermediário usa o valor central do governo do Reino Unido.

A faixa trata apenas dessa questão. Ela não considera o avião realmente usado, a ocupação dele, as condições meteorológicas nem a rota no dia do voo.

## Comparação com outro modelo

Comparamos nossos resultados com o Travel Impact Model do Google, versão 2.0.0, que conta a queima e a produção do combustível, mas não os efeitos em grandes altitudes. Na mesma base, nossos resultados da classe econômica para 18 voos e rotas de exemplo, e nossos resultados da classe executiva para os 12 mais longos, diferem todos em no máximo 25% dos resultados do Google. Um teste automático repete essa comparação a cada mudança.

Não é uma verificação totalmente independente: escolhemos os aviões típicos com a ajuda dessa mesma comparação, e alguns dos valores acima vêm do modelo do Google. Deixamos de fora a rota de Londres a Istambul, porque nela voam aviões tanto de fuselagem estreita quanto de fuselagem larga.

## O que não é contado

- A fabricação do avião e a operação dos aeroportos. Planejamos adicioná-las separadamente.
- Refeições e outros serviços a bordo.
- Os deslocamentos para o aeroporto e do aeroporto.
- Diferenças entre companhias aéreas, como os mapas de assentos de cada uma ou a ocupação dos voos.

## Com o que comparamos o resultado

| Comparação | Valor | Fonte |
|---|---|---|
| Orçamento climático anual de uma pessoa em {budgetYear}, para que o aquecimento não passe de 1,5&nbsp;°C | {budget}&nbsp;kg de CO₂e | {source.yearlyBudget} |
| Média mundial por pessoa, {worldYear} | {world}&nbsp;kg de CO₂e por ano | {source.worldAverage} |
| Média dos SUVs a gasolina nas estradas do Reino Unido, uso do carro e produção da gasolina | {suv}&nbsp;kg de CO₂e por km | {source.averageSuv} |
| Banho quente de banheira, {bathLiters}&nbsp;litros aquecidos de {bathCold}&nbsp;°C a {bathWarm}&nbsp;°C por um aquecedor a gás sem reservatório de água quente, com eficiência estimada de {boiler} | {bath}&nbsp;kg de CO₂e | {source.bathWater}, {source.boilerEfficiency}, {source.naturalGas} |

O orçamento inclui o consumo das famílias, como alimentação, moradia e todas as viagens e deslocamentos. A média mundial inclui todas as emissões de gases de efeito estufa, sem contar o uso da terra, divididas pelo número de pessoas. Nenhum desses valores inclui os efeitos em grandes altitudes, enquanto um resultado os inclui, a menos que você escolha “Só CO₂”.

## Versões

Um link para um resultado guarda a versão da metodologia e a dos dados, então ele continua mostrando o mesmo número mesmo depois de melhorarmos o cálculo.

| Metodologia | O que mudou |
|---|---|
| 2026.1 | Primeira versão |

Os arquivos de parâmetros, o código e os motivos de cada decisão estão [no GitHub](https://github.com/menion/routeprint).
