# 23 · Dezelfde koffie opnieuw gekocht

Gebouwd 26 december 2026. Code: `engine3/src/state.ts` (`BagFacts`, `bagIndexAt`), `app3/src/core/nieuwezak.ts`, `app3/src/ui/screens/NieuweZak.tsx` · tests: `app3/test/nieuwezak.test.ts`, `app3/test/nieuwezak.ui.test.mjs`

## Waarom

Een "zak" in de app is eigenlijk de koffie: klik, proeven, oordeel en smaaklus hangen eraan. Kocht je hem opnieuw, dan waren er twee keuzes, allebei niet goed:

- **Een nieuwe zak toevoegen:** wat de app per zak leerde, begint opnieuw.
- **De bestaande zak bewerken:** oude koppen verliezen hun leeftijd, en de voorraad klopt alleen als je de grammen zelf optelt.

## Hoe het werkt

- Bij de zak staat de knop **Nieuwe zak**: branddatum, grammen, en vanaf welke kop. Standaard je volgende kop; je kunt ook een van de laatste acht koppen kiezen, als je de nieuwe zak al open had.
- De voorraad telt alleen de koppen uit de zak die nu open is. Een restje van de vorige zak telt niet mee; het formulier zegt hoeveel dat volgens de app is.
- Elke kop in het logboek houdt de leeftijd van de zak waar hij uit kwam.
- Het advies verandert niet: alle koppen van de koffie tellen mee zoals voorheen. Of een nieuwe branding een andere klik vraagt, is niet gemeten.
- Voeg je een zak toe met een naam die al bestaat, ook in het archief, dan wijst de app naar deze knop. Een zak uit het archief komt daarbij terug.
- **Weghalen** kan bij "Gekochte zakken". De koppen horen dan weer bij de vorige zak.

## Contract `e3-contract-1.9` (alleen uitgebreid)

`bean.upsert` kent een optioneel veld `newBag: { from }` (epoch-ms). Koppen met een plan vanaf `from` komen uit de nieuwe zak.

- Zonder `newBag` geldt een aanpassing van branddatum of zakgrootte voor de zak die nu open is.
- `BeanFacts.bags` heeft altijd minstens één zak, op begintijd. `BeanFacts.fields` geeft de gegevens van de laatste.
- **Waarom geen nieuw soort gebeurtenis?** Een oudere versie weigert een onbekende soort (`validateEvent`). Dit veld laat hij door; hij toont dan de nieuwe datum en trekt alle koppen van de nieuwe zakgrootte af.
