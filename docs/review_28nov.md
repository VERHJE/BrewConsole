# Brew Console · review 28 november 2026

Op `main` (`36305bb`, na PR #107), na de review van 17 november en alle stappen daaruit. De app is niet veranderd. Elke bevinding heeft bewijs: een bestand en regel, een meting of een schermafbeelding. De nummers gaan verder waar die van 17 november ophielden. Prioriteit: **H** = nu doen, **M** = volgende ronde, **L** = onderhoud.

**Stand 28 nov:** alles uitgevoerd behalve R3 (zie `bouwbesluiten_v4.md`, "Review 28 nov: uitvoering"). Twee correcties op dit rapport: de nieuwe axe vond wél iets (de kwartsterknoppen, zie C6), en R6 hieronder.

## Wat goed is

- **De engine leert dicht bij het optimum.** De meetopstelling (`npm run e3:eval`, 60 herhalingen per wereld, 8 zakken × 10 koppen) geeft dit beeld:

  | Wereld | Vast recept | Engine 3 | Orakel (kent de voorkeur) |
  |---|---|---|---|
  | basis | 24 % | 47 % | 52 % |
  | veel ruis | 23 % | 32 % | 35 % |
  | zakken verschillen veel | 25 % | 43 % | 52 % |

  Het getal is het aandeel koppen dat "precies goed" is. In geen enkele wereld gaat de engine tegen het oordeel van de proever in (0 %).
- **Testen:** 426 tests (engine 184, app 242), ook in WebKit in CI. axe 4.14, de nieuwste versie, vindt met de WCAG 2.2 AA-regels niets op 15 schermen.
- **Code:** 3 typeontsnappingen in de hele app (`as unknown as`, voor `AudioContext` en `wakeLock`), geen `TODO` of `FIXME`. Het grootste scherm (`Zetten.tsx`) heeft 288 regels.
- **Bundel:** `app.js` is 87 kB en een gedeeld deel 37 kB, beide met gzip. De QR-lezer (131 kB) laadt pas als je een foto kiest.
- **Live site:** de beveiligingsheaders, de CSP en de omleiding van `/app3/` staan er sinds deze week op.

## 1. Recepten en engine

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| R4 | H | "Goed om te weten" zegt dat de eindtijd nog niet uit eigen zetsels geleerd is, ook als dat wel zo is | Voorbeeldlogboek met 8 koppen, V60 250 g. De band is geleerd: 3:18–3:41 in plaats van de bronwaarde. Toch staat er "Het einde bij deze hoeveelheid is nog niet uit eigen zetsels geleerd; de band komt uit de bron". `recipe.ts:150` zet de melding bij elke andere hoeveelheid dan de bron. `engine.ts:118–119` vervangt daarna de band door de geleerde, maar laat de melding staan | De melding alleen tonen als de band echt uit de bron komt; test erbij |
| R5 | M | Twee eindtijden die elkaar kunnen tegenspreken | Kasuya op 250 g: "Verwacht klaar tussen 3:18 en 3:41" en, onder "Na de laatste giet", "Haal de V60 eraf op 3:30" (de bron) | Loopt de geleerde band voorbij het moment uit de bron, dan zegt de zin dat: "De bron haalt de V60 eraf op 3:30; jouw koppen lopen meestal tot 3:41 door." |
| R6 | L | *Gecorrigeerd op 28 nov.* `npm run e3:eval` draaide alleen de meting van de sterkte | Eerst schreef ik hier dat de molen niet gemeten werd en dat R4 daardoor niet opviel. Allebei onjuist: `engine3/eval/grind-sim.ts` (acht werelden) en `technique-sim.ts` bestaan al en worden getest in `grind.test.ts` en `technique.test.ts`; R4 ging over de tekst van een melding, die een simulatie niet meet | `e3:eval` draait alle drie de metingen |
| R7 | L | Nog open aannames in recepten | `techniques.ts`: de laatste giet van Gagné (60 s, plaatshouder), Wendelboe 96 °C (aanname), de temperatuur van April (tweedehands bron). `chemex-techniques.ts`: drie plaatshouders voor gietmomenten en één onbekende Chemex-grootte | Per punt bronnenonderzoek. Voor Wendelboe kan ook een eigen proef 96 tegen 100 °C; "proeven A tegen B" bestaat al in de app |
| R3 | L | (van 17 nov) Het effect van het filterpapier wordt nog niet gebruikt | Bewust; er zijn nog te weinig koppen per filter | Na een paar koppen per filter |

## 2. Werking en uitrol

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| O4 | H | De live site liep weer achter, nu door een verwisselde zip | 28 nov: live draait `0639371`, `main` is `5fe5c3d`. In het gesprek stonden meerdere bestanden die allemaal `brewconsole-dist.zip` heetten | De zip heet voortaan naar zijn versie (`brewconsole-5fe5c3d.zip`). Plus `npm run live:check`: vergelijkt de versie op de site met een verse build en zegt "gelijk" of "loopt achter" |
| O5 | M | De CI gebruikt acties op een verouderde Node | Elke run waarschuwt: "Node.js 20 is deprecated … actions/checkout@v4, actions/setup-node@v4 … forced to run on Node.js 24" | Naar `@v5`. Dit verandert de CI en vraagt dus je akkoord |
| O6 | M | De WebKit-job hangt af van de Ubuntu-pakketserver | 18 nov: een run brak na 20 minuten af tijdens het installeren van systeempakketten, nog voordat er een test draaide; bij herhaling was hij groen | Draaien in de container van Playwright (`mcr.microsoft.com/playwright:v1.62.1`), die alle pakketten al heeft: geen apt meer. Daarna kan de job een vereiste check worden (vervolg op O1). Vraagt je akkoord |
| C6 | L | Een paar pakketten lopen achter | `npm outdated`: axe-core 4.10.3 → 4.14.1 (*gecorrigeerd:* in de testreeks vond de nieuwe axe wel iets, op de kwartsterknoppen; die zaten niet in de meting hierboven), fast-check 4.10.2 → 4.11.0, wrangler 4.158 → 4.169 | Die drie bijwerken. Playwright (1.62 → 1.65) bewust niet: de browser in deze werkomgeving hoort bij 1.62. Preact 11 (een nieuwe hoofdversie) is niet nodig |

## 3. UI/UX

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| U5 | L | Het smaakprofiel toont vergelijkingen zonder iets om mee te vergelijken | Met één zak: "Bloemig 8× ±0", "Fruitig 8× ±0", "Gewassen 8× ±0", "Licht 8× ±0". Alle koppen vallen in dezelfde groep, dus het verschil is altijd 0 | Een indeling (smaakgroep, proces, branding) alleen tonen als er minstens twee groepen zijn; anders één zin: "Zinvol zodra je verschillende zakken hebt geproefd" |
| U6 | L | "Wissen" staat tussen de waterbedrijven alsof het er een is | Meer → Water → Snel invullen: Dunea, Waternet, PWN, SCA-richtwaarde, Wissen | "Wissen" als losse tekstknop onder de keuzes |

## Voorgestelde volgorde

1. **Nu (geen besluit nodig):** R4 (foute melding), O4 (zip met versie in de naam en een controle van de live versie), R5, U5, U6, C6.
2. **Besluiten:** O5 en O6 (de CI aanpassen: acties naar v5, WebKit in de Playwright-container en daarna verplicht), R6 (molen in de meetopstelling: ja of nee), R7 (bronnenonderzoek of eigen proef).
3. **Later:** R3 (filtereffect, zodra er gegevens zijn).

Niet in deze review: wat alleen op een echte iPhone of iPad te zien is (synchroniseren tussen twee toestellen, foto's, offline, de knoppen van Proeven). Dat staat open bij Jelle sinds de upload van 28 november.
